import SwiftUI
import WebKit

/// Shows the live Orbit, so web updates arrive here without installing the app again.
/// bridge.js runs inside the page and talks to this class.
@MainActor
final class OrbitPage: NSObject, ObservableObject {
    static let shared = OrbitPage()

    @Published var trouble: String?
    let web: WKWebView
    private let host: String
    private var saved: [ObjectIdentifier: URL] = [:]

    private override init() {
        host = Bundle.main.object(forInfoDictionaryKey: "OrbitHost") as? String ?? ""
        let setup = WKWebViewConfiguration()
        // Together with WKAppBoundDomains in Info.plist, this lets the page keep itself for offline use.
        setup.limitsNavigationsToAppBoundDomains = true
        setup.allowsInlineMediaPlayback = true
        web = WKWebView(frame: .zero, configuration: setup)
        super.init()

        let device = UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
        let early = "Object.defineProperty(navigator,'standalone',{value:true,configurable:true});window.orbitDevice='\(device)';"
        let scripts = web.configuration.userContentController
        scripts.addUserScript(WKUserScript(source: early, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let file = Bundle.main.url(forResource: "bridge", withExtension: "js"), let bridge = try? String(contentsOf: file, encoding: .utf8) {
            scripts.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        scripts.addScriptMessageHandler(self, contentWorld: .page, name: "orbit")

        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.backgroundColor = .systemBackground
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        if #available(iOS 16.4, *) { web.isInspectable = true }
        NotificationCenter.default.addObserver(forName: Waiting.added, object: nil, queue: .main) { [weak self] _ in Task { @MainActor [weak self] in self?.poke() } }
        open()
    }

    func open() {
        trouble = nil
        guard let url = URL(string: "https://\(host)/") else { trouble = "The address in the app isn't right."; return }
        web.load(URLRequest(url: url))
    }

    /// Something is waiting for the page. If it isn't open yet, it asks by itself once it is.
    func poke() {
        guard UIApplication.shared.applicationState != .background else { return } // the page asks again when it is back
        web.evaluateJavaScript("window.OrbitApp && OrbitApp.poke(); 0", completionHandler: nil)
    }

    /// Before Orbit locks: nothing stays open on top of the lock, and the keyboard goes away.
    func cover() {
        web.endEditing(true)
        web.window?.rootViewController?.dismiss(animated: false)
    }

    private func answer(_ body: [String: Any]) async throws -> Any? {
        switch body["do"] as? String {
        case "take": return UIApplication.shared.applicationState == .background ? [] : Waiting.takeAll() // iOS could pause the page before it has saved them
        case "status": return await Reminders.shared.status()
        case "ask": return await Reminders.shared.ask()
        case "plan":
            return await Reminders.shared.replace(with: body["list"] as? [[String: Any]] ?? [], done: body["done"] as? [String] ?? [])
        case "show":
            let data = (body["state"] as? [String: Any]).flatMap { try? JSONSerialization.data(withJSONObject: $0) }
            let state = data.flatMap { try? JSONDecoder().decode(Snapshot.self, from: $0) }
            if data != nil && state == nil { return false }
            guard !Waiting.any else { return true }
            Snapshot.write(state)
            await Live.show(state)
            Stay.shared.check(state?.study)
            return true
        case "test": return await Reminders.shared.test()
        case "about": return Lock.shared.about()
        case "lock":
            try await Lock.shared.turn(body["on"] as? Bool ?? false)
            return Lock.shared.about()
        case "healthAsk":
            try await Health.shared.ask(period: body["period"] as? Bool ?? false)
            return true
        case "health":
            var got = try await Health.shared.read(days: body["days"] as? Int ?? 7, zone: body["zone"] as? String ?? "")
            if body["period"] as? Bool == true { got["flow"] = try? await Health.shared.readPeriod() } // the rest still counts without it
            return got
        case "period":
            try await Health.shared.savePeriod(body["list"] as? [[String: Any]] ?? [], from: body["from"] as? String ?? "", to: body["to"] as? String ?? "")
            return true
        case "settings":
            if let url = URL(string: UIApplication.openSettingsURLString) { _ = await UIApplication.shared.open(url) }
            return true
        case "theme":
            let theme = body["theme"] as? String
            web.window?.overrideUserInterfaceStyle = theme == "dark" ? .dark : theme == "light" ? .light : .unspecified
            return true
        default: return nil
        }
    }

    private func share(_ file: URL) {
        guard var top = web.window?.rootViewController else { return }
        while let next = top.presentedViewController { top = next }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = web
        sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
        top.present(sheet, animated: true)
    }
}

extension OrbitPage: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == host, let body = message.body as? [String: Any] else { return (nil, "Not allowed") }
        do { return (try await answer(body), nil) } catch { return (nil, error.localizedDescription) }
    }
}

extension OrbitPage: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if action.shouldPerformDownload { return .download }
        if let frame = action.targetFrame, !frame.isMainFrame { return .allow }
        guard let url = action.request.url else { return .cancel }
        if action.targetFrame != nil, url.host == host || url.scheme == "about" { return .allow }
        // Notion, Claude and everything else opens in its own app or in Safari.
        if ["https", "http", "mailto", "tel"].contains(url.scheme ?? "") { _ = await UIApplication.shared.open(url) }
        return .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { trouble = nil }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let code = (error as NSError).code
        if code != NSURLErrorCancelled && code != 102 { trouble = error.localizedDescription }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { open() }

    // Orbit uses motion only for the face-down study timer.
    func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo) async -> WKPermissionDecision {
        origin.host == host ? .grant : .deny
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
}

extension OrbitPage: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(suggestedFilename)
        saved[ObjectIdentifier(download)] = file
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let file = saved.removeValue(forKey: ObjectIdentifier(download)) { share(file) }
    }
}
