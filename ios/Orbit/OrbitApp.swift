import LocalAuthentication
import SwiftUI

@main
struct OrbitApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup { Home() }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        Reminders.shared.begin()
        return true
    }
}

struct Home: View {
    @ObservedObject private var page = OrbitPage.shared
    @ObservedObject private var lock = Lock.shared
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ZStack {
            Color(uiColor: .systemBackground)
            PageView().allowsHitTesting(!lock.locked).accessibilityHidden(lock.locked)
            if let trouble = page.trouble {
                VStack(spacing: 16) {
                    Text("Can't reach Orbit").font(.headline)
                    Text(trouble).font(.footnote).foregroundColor(.secondary).multilineTextAlignment(.center)
                    Button("Try again") { page.open() }.buttonStyle(.borderedProminent)
                }
                .padding(32)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(uiColor: .systemBackground))
            }
            // Also while you switch apps, so the app switcher doesn't show your day.
            if lock.on && (lock.locked || phase != .active) { LockCover(lock: lock) }
        }
        .ignoresSafeArea()
        .onAppear { lock.moved(to: phase) }
        .onChange(of: phase) { lock.moved(to: $0) }
        .onOpenURL { url in
            // From the widgets. These only open something, since any app can use such a link.
            let what = url.host ?? ""
            if ["studyOpen", "food", "purchase", "check", "catch"].contains(what) { Waiting.add(what) }
            if what == "open" { Waiting.add("open", ["tab": url.lastPathComponent]) }
        }
    }
}

struct LockCover: View {
    @ObservedObject var lock: Lock

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "star.fill").font(.system(size: 52)).foregroundColor(Color(red: 0.90, green: 0.70, blue: 0.75)).accessibilityHidden(true)
            if lock.locked {
                Text("Orbit is locked").font(.headline)
                Button { lock.ask() } label: { Text("Unlock").fontWeight(.semibold).foregroundColor(.black).frame(minWidth: 140, minHeight: 34) }
                    .buttonStyle(.borderedProminent).tint(Color(red: 0.90, green: 0.70, blue: 0.75))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(uiColor: .systemBackground))
    }
}

/// Face ID, Touch ID or the passcode, on this device only. The passcode always works, so nobody gets shut out.
@MainActor
final class Lock: ObservableObject {
    static let shared = Lock()
    @Published private(set) var on: Bool
    @Published private(set) var locked: Bool
    private var left: Date?, due = true, asking = false

    private init() {
        let kept = UserDefaults.standard.bool(forKey: "lock")
        on = kept
        locked = kept
    }

    /// Locks after a minute away, so a quick look at another app doesn't ask again.
    func moved(to phase: ScenePhase) {
        if phase == .background {
            if left == nil { left = Date() }
            due = true
        } else if phase == .active {
            if on, let left, abs(Date().timeIntervalSince(left)) >= 60 { locked = true; OrbitPage.shared.cover() }
            left = nil
            if locked, due { due = false; ask() } // once by itself, then with the button
        }
    }

    func ask() {
        guard !asking else { return }
        asking = true
        Task {
            defer { asking = false }
            let check = LAContext()
            var trouble: NSError?
            // Without a passcode on the device there is nothing to check against.
            if !check.canEvaluatePolicy(.deviceOwnerAuthentication, error: &trouble) {
                if trouble?.code == LAError.passcodeNotSet.rawValue { locked = false }
                return
            }
            if (try? await check.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Open Orbit")) == true { locked = false }
        }
    }

    func turn(_ want: Bool) async throws {
        guard want != on else { return }
        let check = LAContext()
        var trouble: NSError?
        guard check.canEvaluatePolicy(.deviceOwnerAuthentication, error: &trouble) else {
            if !want { set(false); return }
            throw Health.Trouble("Set a passcode on this device first.")
        }
        guard (try? await check.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: want ? "Lock Orbit" : "Turn off the lock")) == true else { throw Health.Trouble("Nothing was changed.") }
        set(want)
    }

    private func set(_ want: Bool) {
        UserDefaults.standard.set(want, forKey: "lock")
        on = want
        locked = false
    }

    func about() -> [String: Any] {
        let check = LAContext()
        _ = check.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        let kind = check.biometryType == .faceID ? "Face ID" : check.biometryType == .touchID ? "Touch ID" : "Passcode"
        return ["on": on, "kind": kind, "until": (Signing.ends?.timeIntervalSince1970 ?? 0) * 1000]
    }
}

struct PageView: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView { OrbitPage.shared.web }
    func updateUIView(_ view: UIView, context: Context) {}
}
