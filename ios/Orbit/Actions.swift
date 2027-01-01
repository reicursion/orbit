import AppIntents

// Shortcuts actions need iOS 16. On an older iPhone they just aren't there.

@available(iOS 16.0, *)
struct LogMeds: AppIntent {
    static var title: LocalizedStringResource = "Log daily meds"
    static var description = IntentDescription("Marks today's daily meds as taken.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("meds"); return .result() }
}

@available(iOS 16.0, *)
struct LogVitamins: AppIntent {
    static var title: LocalizedStringResource = "Log vitamins"
    static var description = IntentDescription("Marks today's vitamins as taken.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("vit"); return .result() }
}

@available(iOS 16.0, *)
struct LogADHDMeds: AppIntent {
    static var title: LocalizedStringResource = "Log ADHD meds"
    static var description = IntentDescription("Adds one dose at the time it is now.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("adhd"); return .result() }
}

@available(iOS 16.0, *)
struct StudyTimer: AppIntent {
    static var title: LocalizedStringResource = "Start or pause study timer"
    static var description = IntentDescription("Starts the timer, or pauses it if it's running. Without a subject it uses the last one you studied.")
    static var openAppWhenRun = true
    @Parameter(title: "Subject") var subject: String?
    func perform() async throws -> some IntentResult { Waiting.add("studyToggle", ["subject": subject ?? ""]); return .result() }
}

@available(iOS 16.0, *)
struct FinishStudy: AppIntent {
    static var title: LocalizedStringResource = "Finish study timer"
    static var description = IntentDescription("Stops the timer and saves the time.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("studyFinish"); return .result() }
}

// Two for an automation in Shortcuts: when a distracting app opens, if Studying now, then Stay on task.
@available(iOS 16.0, *)
struct StudyingNow: AppIntent {
    static var title: LocalizedStringResource = "Studying now"
    static var description = IntentDescription("Says if the study timer is running. It says no on a break, and for 5 minutes after Let me in.")
    func perform() async throws -> some IntentResult & ReturnsValue<Bool> { .result(value: Stay.needed != nil) }
}

@available(iOS 16.0, *)
struct StayOnTask: AppIntent {
    static var title: LocalizedStringResource = "Stay on task"
    static var description = IntentDescription("Opens Orbit with your subject and timer. For an automation that runs when you open an app that distracts you.")
    static var openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult { Stay.shared.show(); return .result() }
}

@available(iOS 17.0, *)
struct ShowNextClass: LiveActivityIntent {
    static var title: LocalizedStringResource = "Show next class"
    static var description = IntentDescription("Puts your next event with a place in the Dynamic Island and on the Lock Screen, if it starts within 3 hours.")
    func perform() async throws -> some IntentResult { await Live.next(Snapshot.read()?.seen(at: Date()), ahead: 108e5, again: true); return .result() }
}

@available(iOS 16.0, *)
struct AddPurchase: AppIntent {
    static var title: LocalizedStringResource = "Add a purchase"
    static var description = IntentDescription("Opens the purchase form, already filled with what you give it. You still press Add.")
    static var openAppWhenRun = true
    @Parameter(title: "What") var what: String?
    @Parameter(title: "Amount") var amount: Double?
    func perform() async throws -> some IntentResult {
        Waiting.add("purchase", ["what": what ?? "", "amount": amount.map { $0 == $0.rounded() ? String(format: "%.0f", $0) : String(format: "%.2f", $0) } ?? ""])
        return .result()
    }
}

@available(iOS 16.0, *)
struct OpenCheckIn: AppIntent {
    static var title: LocalizedStringResource = "Open check-in"
    static var description = IntentDescription("Opens today's check-in.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("check"); return .result() }
}

@available(iOS 16.0, *)
struct CatchThought: AppIntent {
    static var title: LocalizedStringResource = "Catch a thought"
    static var description = IntentDescription("Saves it to your Bucket. Without text, Orbit opens with the box ready.")
    static var openAppWhenRun = true
    @Parameter(title: "Text") var text: String?
    func perform() async throws -> some IntentResult { Waiting.add("catch", ["text": text ?? ""]); return .result() }
}

@available(iOS 16.0, *)
struct OrbitShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LogMeds(), phrases: ["Log my meds in \(.applicationName)"], shortTitle: "Log daily meds", systemImageName: "pills")
        AppShortcut(intent: LogVitamins(), phrases: ["Log my vitamins in \(.applicationName)"], shortTitle: "Log vitamins", systemImageName: "leaf")
        AppShortcut(intent: LogADHDMeds(), phrases: ["Log ADHD meds in \(.applicationName)"], shortTitle: "Log ADHD meds", systemImageName: "bolt")
        AppShortcut(intent: StudyTimer(), phrases: ["Start studying in \(.applicationName)"], shortTitle: "Study timer", systemImageName: "timer")
        AppShortcut(intent: AddPurchase(), phrases: ["Add a purchase in \(.applicationName)"], shortTitle: "Add a purchase", systemImageName: "cart")
        AppShortcut(intent: OpenCheckIn(), phrases: ["Open my check-in in \(.applicationName)"], shortTitle: "Check-in", systemImageName: "sun.max")
        AppShortcut(intent: CatchThought(), phrases: ["Catch a thought in \(.applicationName)"], shortTitle: "Catch a thought", systemImageName: "tray.and.arrow.down")
    }
}
