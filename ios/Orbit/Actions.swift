import AppIntents
import Foundation

/// What was asked for outside the page. It waits here until Orbit is open and signed in, with the time it was asked.
enum Waiting {
    private static let key = "waiting"

    static func add(_ what: String, _ more: [String: String] = [:]) {
        var item = more
        item["do"] = what
        item["at"] = String(Int(Date().timeIntervalSince1970 * 1000))
        UserDefaults.standard.set(all() + [item], forKey: key)
        Task { @MainActor in OrbitPage.shared.poke() }
    }

    static func takeAll() -> [[String: String]] {
        let list = all()
        if !list.isEmpty { UserDefaults.standard.removeObject(forKey: key) }
        return list
    }

    private static func all() -> [[String: String]] {
        UserDefaults.standard.array(forKey: key) as? [[String: String]] ?? []
    }
}

struct LogMeds: AppIntent {
    static var title: LocalizedStringResource = "Log daily meds"
    static var description = IntentDescription("Marks today's daily meds as taken.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("meds"); return .result() }
}

struct LogVitamins: AppIntent {
    static var title: LocalizedStringResource = "Log vitamins"
    static var description = IntentDescription("Marks today's vitamins as taken.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("vit"); return .result() }
}

struct LogADHDMeds: AppIntent {
    static var title: LocalizedStringResource = "Log ADHD meds"
    static var description = IntentDescription("Adds one dose at the time it is now.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("adhd"); return .result() }
}

struct StudyTimer: AppIntent {
    static var title: LocalizedStringResource = "Start or pause study timer"
    static var description = IntentDescription("Starts the timer, or pauses it if it's running. Without a subject it uses the last one you studied.")
    static var openAppWhenRun = true
    @Parameter(title: "Subject") var subject: String?
    func perform() async throws -> some IntentResult { Waiting.add("studyToggle", ["subject": subject ?? ""]); return .result() }
}

struct FinishStudy: AppIntent {
    static var title: LocalizedStringResource = "Finish study timer"
    static var description = IntentDescription("Stops the timer and saves the time.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("studyFinish"); return .result() }
}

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

struct OpenCheckIn: AppIntent {
    static var title: LocalizedStringResource = "Open check-in"
    static var description = IntentDescription("Opens today's check-in.")
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { Waiting.add("check"); return .result() }
}

struct CatchThought: AppIntent {
    static var title: LocalizedStringResource = "Catch a thought"
    static var description = IntentDescription("Saves it to your Bucket. Without text, Orbit opens with the box ready.")
    static var openAppWhenRun = true
    @Parameter(title: "Text") var text: String?
    func perform() async throws -> some IntentResult { Waiting.add("catch", ["text": text ?? ""]); return .result() }
}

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
