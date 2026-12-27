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

    var body: some View {
        ZStack {
            Color(uiColor: .systemBackground)
            PageView()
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
        }
        .ignoresSafeArea()
        .onOpenURL { url in
            // From the widgets. These only open something, since any app can use such a link.
            let what = url.host ?? ""
            if ["studyOpen", "food", "purchase", "check", "catch"].contains(what) { Waiting.add(what) }
            if what == "open" { Waiting.add("open", ["tab": url.lastPathComponent]) }
        }
    }
}

struct PageView: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView { OrbitPage.shared.web }
    func updateUIView(_ view: UIView, context: Context) {}
}
