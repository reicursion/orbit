import LocalAuthentication
import SwiftUI
import UserNotifications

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
    @ObservedObject private var stay = Stay.shared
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
            if let study = stay.study { StayView(stay: stay, study: study) }
        }
        .ignoresSafeArea()
        .onAppear { lock.moved(to: phase) }
        .onChange(of: stay.study == nil) { if $0 { lock.moved(to: phase) } }
        .onChange(of: phase) {
            stay.moved(to: $0)
            lock.moved(to: $0)
            if $0 != .background { Task { if let x = Snapshot.read()?.seen(at: Date()) { await Live.next(x) } } }
        }
        .onOpenURL { url in
            // From the widgets. These only open something, since any app can use such a link.
            let what = url.host ?? ""
            if ["studyOpen", "food", "purchase", "check", "catch"].contains(what) { Waiting.add(what) }
            if what == "open" { Waiting.add("open", ["tab": url.lastPathComponent]) }
        }
    }
}

/// What shows when a distracting app was opened while the timer runs. iOS can't be told to block an app, so this only asks.
@MainActor
final class Stay: ObservableObject {
    static let shared = Stay()
    nonisolated static let id = "stay"
    private nonisolated static let kept = "stay-until"
    @Published private(set) var study: Snapshot.Study?
    @Published private(set) var letIn = false

    /// The timer, if it is running and nobody was let in just now. After 8 hours it was probably forgotten.
    nonisolated static var needed: Snapshot.Study? {
        guard Shared.now >= UserDefaults.standard.double(forKey: kept), let s = Snapshot.read()?.study, s.on, Shared.now - s.since < 288e5 else { return nil }
        return s
    }

    func show() {
        letIn = false
        study = Self.needed
        if study != nil { OrbitPage.shared.cover() }
    }

    /// The page knows better, for example when the timer was stopped on another device.
    func check(_ now: Snapshot.Study?) {
        guard now?.on != true else { return }
        study = nil
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.id])
    }

    func moved(to phase: ScenePhase) { if phase == .background { study = nil } }

    func keep() {
        UserDefaults.standard.removeObject(forKey: Self.kept)
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.id])
        Waiting.add("open", ["tab": "study"])
        study = nil
    }

    func rest() {
        Task {
            await Act.study("pause")
            Waiting.add("open", ["tab": "study"])
            study = nil
        }
    }

    func fiveMinutes() {
        UserDefaults.standard.set(Shared.now + 3e5, forKey: Self.kept)
        letIn = true
        let content = UNMutableNotificationContent()
        content.title = study?.n ?? "Orbit"
        content.body = "That was 5 minutes. Your timer is still going."
        content.sound = .default
        content.threadIdentifier = Self.id
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Self.id, content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 300, repeats: false)))
    }
}

struct StayView: View {
    @ObservedObject var stay: Stay
    let study: Snapshot.Study
    private let rose = Color(red: 0.90, green: 0.70, blue: 0.75)

    private var dot: Color {
        let n = UInt64(study.c.dropFirst(), radix: 16) ?? 0xE6B3C0
        return Color(red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }

    private var clock: Text {
        if #available(iOS 16.0, *) { return Text(timerInterval: study.start...study.start.addingTimeInterval(24 * 36e2), countsDown: false) }
        return Text(study.start, style: .timer)
    }

    private func wide(_ text: String, _ back: Color, _ front: Color, _ act: @escaping () -> Void) -> some View {
        Button(action: act) { Text(text).font(.system(.body, design: .monospaced).weight(.semibold)).foregroundColor(front).frame(maxWidth: .infinity, minHeight: 52).background(back, in: RoundedRectangle(cornerRadius: 12, style: .continuous)) }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Spacer()
            Circle().fill(dot).frame(width: 36, height: 36).accessibilityHidden(true)
            Text("You're studying\n\(study.n)").font(.system(.title2, design: .monospaced).weight(.semibold)).fixedSize(horizontal: false, vertical: true)
            clock.font(.system(size: 52, weight: .bold, design: .monospaced)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
            Text(stay.letIn ? "You have 5 minutes. Swipe right along the bottom edge of the screen to go back." : "That app can wait. Your timer is still going.").font(.system(.subheadline, design: .monospaced)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
            Spacer()
            wide("Keep studying", rose, .black) { stay.keep() }
            wide("Take a break", Color(uiColor: .secondarySystemBackground), .primary) { stay.rest() }
            Button { stay.fiveMinutes() } label: { Text("Let me in for 5 minutes").font(.system(.subheadline, design: .monospaced).weight(.semibold)).foregroundColor(.secondary).frame(maxWidth: .infinity, minHeight: 44) }.opacity(stay.letIn ? 0 : 1).disabled(stay.letIn)
        }
        .padding(.horizontal, 28)
        .padding(.top, 70)
        .padding(.bottom, 44)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(uiColor: .systemBackground))
        .accessibilityAddTraits(.isModal)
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
            if locked, due, Stay.shared.study == nil { due = false; ask() } // once by itself, then with the button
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
