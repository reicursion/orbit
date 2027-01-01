import ActivityKit
import AppIntents
import SwiftUI
import UserNotifications
import WidgetKit

// Used by the app and by its widgets. What they share sits in a folder both can open.

enum Shared {
    static let folder: URL = {
        let files = FileManager.default
        let group = Bundle.main.object(forInfoDictionaryKey: "OrbitGroup") as? String ?? ""
        let base = files.containerURL(forSecurityApplicationGroupIdentifier: group) ?? files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let here = base.appendingPathComponent("orbit", isDirectory: true)
        try? files.createDirectory(at: here.appendingPathComponent("waiting", isDirectory: true), withIntermediateDirectories: true)
        return here
    }()
    static var now: Double { Date().timeIntervalSince1970 * 1000 }
}

/// What was asked for outside the page. It waits here until Orbit is open and signed in, with the time it was asked.
/// Each one is its own file, so the app and its widgets can't lose each other's.
enum Waiting {
    static let added = Notification.Name("orbit-waiting")
    private static let folder = Shared.folder.appendingPathComponent("waiting", isDirectory: true)

    static func add(_ what: String, _ more: [String: String] = [:], at: Double = Shared.now) {
        var item = more
        item["do"] = what
        item["at"] = String(Int(at))
        guard let data = try? JSONEncoder().encode(item) else { return }
        try? data.write(to: folder.appendingPathComponent("\(Int(Shared.now * 1000))-\(UUID().uuidString).json"), options: .atomic)
        NotificationCenter.default.post(name: added, object: nil)
    }

    static var any: Bool { ((try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []).contains { $0.pathExtension == "json" } }

    /// In the order they were asked. Each is handed over once.
    static func takeAll() -> [[String: String]] {
        let files = ((try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []).filter { $0.pathExtension == "json" }
        return files.sorted { $0.lastPathComponent < $1.lastPathComponent }.compactMap { file in
            guard let data = try? Data(contentsOf: file) else { return nil }
            try? FileManager.default.removeItem(at: file)
            return try? JSONDecoder().decode([String: String].self, from: data)
        }
    }
}

/// What Orbit last knew, for the widgets. bridge.js writes it. Times are milliseconds.
struct Snapshot: Codable, Equatable {
    struct Dose: Codable, Equatable {
        var how: String?
        var at: Double?
        var due: String?
    }
    struct Event: Codable, Hashable {
        var n: String
        var s: Double
        var e: Double
        var loc: String?
        var c: String?
    }
    struct Due: Codable, Hashable {
        var n: String
        var d: String
        var c: String?
    }
    struct Study: Codable, Hashable {
        var id: String
        var task: String?
        var step: String?
        var n: String
        var what: String?
        var c: String
        var on: Bool
        /// Time counted before `since`. While it runs, `since` is when it last started; on a break, when the break began.
        var base: Double
        var since: Double
        /// Studied today, counted before `since`.
        var today: Double?

        var start: Date { Date(ms: since - base) }
    }

    /// Days left until a date, like an exam. The days are counted when it is shown.
    struct Count: Codable, Hashable {
        var n: String
        var d: String
        var tm: String?
        var c: String?
    }
    /// The short timer, 10 minutes unless it says otherwise.
    struct Ten: Codable, Hashable {
        var text: String
        var end: Double
        var min: Double?

        var length: Double { min ?? 10 }
    }

    var until: Double
    var meds: Dose
    var vit: Dose
    var adhd: Double?
    var events: [Event]
    var due: [Due]
    var study: Study?
    var ten: Ten?
    var counts: [Count]?
    /// Features turned off in Orbit.
    var off: [String]?
    var studied: Double
    var h24: Bool
    /// After how many minutes of a break to say so.
    var breaks: [Double]?

    func has(_ feature: String) -> Bool { !(off ?? []).contains(feature) }

    private static let file = Shared.folder.appendingPathComponent("snapshot.json")

    static func read() -> Snapshot? {
        guard let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Snapshot.self, from: data)
    }

    static func write(_ new: Snapshot?) {
        if let new, let data = try? JSONEncoder().encode(new) { try? data.write(to: file, options: .atomic) } else { try? FileManager.default.removeItem(at: file) }
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// The same, seen at another time: when Orbit's next day starts, nothing is logged yet.
    func seen(at date: Date) -> Snapshot {
        var x = self
        let t = date.timeIntervalSince1970 * 1000
        guard t >= until else { return x }
        x.meds.how = nil; x.meds.at = nil
        x.vit.how = nil; x.vit.at = nil
        x.adhd = nil
        x.studied = 0
        x.study?.today = 0
        while x.until <= t { x.until += 864e5 }
        return x
    }
}

extension Date {
    init(ms: Double) { self.init(timeIntervalSince1970: ms / 1000) }
}

/// What the buttons do without opening Orbit. Orbit itself saves it the next time it opens, with the time of the tap.
enum Act {
    /// `day` and `end` come with a reminder: the day it was for, and when that day is over.
    static func took(_ kinds: Set<String>, day: String? = nil, end: Double? = nil) async {
        let at = Shared.now
        if let day, let end, at >= end { // an old reminder, so today's dose and reminders stay as they are
            for kind in kinds.sorted() { Waiting.add(kind, ["d": day], at: at) }
            return
        }
        for kind in kinds.sorted() { Waiting.add(kind, at: at) }
        let seen = Snapshot.read()?.seen(at: Date())
        if var x = seen {
            if kinds.contains("meds"), x.meds.how == nil { x.meds.how = "Taken"; x.meds.at = at }
            if kinds.contains("vit"), x.vit.how == nil { x.vit.how = "Taken"; x.vit.at = at }
            if kinds.contains("adhd") { x.adhd = at }
            Snapshot.write(x)
        }
        await hush(kinds, before: seen?.until ?? at + 432e5)
    }

    /// Takes back what is still due today for a dose that is logged. One that was for both goes on for the other.
    private static func hush(_ kinds: Set<String>, before end: Double) async {
        let center = UNUserNotificationCenter.current()
        for one in await center.pendingNotificationRequests() {
            let doses = about(one.content)
            guard let at = one.content.userInfo["at"] as? Double, at < end, !doses.isDisjoint(with: kinds) else { continue }
            let wait = at / 1000 - Date().timeIntervalSince1970
            guard let left = doses.subtracting(kinds).first, wait > 3, let content = one.content.mutableCopy() as? UNMutableNotificationContent else {
                center.removePendingNotificationRequests(withIdentifiers: [one.identifier])
                continue
            }
            content.threadIdentifier = left
            content.categoryIdentifier = "dose"
            content.userInfo["also"] = [String]()
            content.body = "\(left == "meds" ? "Daily meds" : "Vitamins") aren't logged yet. If you took them, tap and hold, then Taken."
            try? await center.add(UNNotificationRequest(identifier: one.identifier, content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
        let shown = await center.deliveredNotifications().filter { about($0.request.content).isSubset(of: kinds) }
        center.removeDeliveredNotifications(withIdentifiers: shown.map { $0.request.identifier })
    }

    /// Which doses a reminder is about.
    static func about(_ content: UNNotificationContent) -> Set<String> {
        Set([content.threadIdentifier] + (content.userInfo["also"] as? [String] ?? []))
    }

    static func study(_ what: String) async {
        let at = Shared.now
        guard var x = Snapshot.read()?.seen(at: Date()), var s = x.study else { return }
        if what != "resume" { UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["stay"]) } // "That was 5 minutes" is only for a running timer
        switch what {
        case "pause" where s.on:
            Waiting.add("studyPause", at: at)
            x.studied += max(0, at - s.since)
            s.base += max(0, at - s.since)
            s.today = s.today.map { $0 + max(0, at - s.since) }
            s.since = at
            s.on = false
            x.study = s
        case "resume" where !s.on:
            Waiting.add("studyResume", ["sub": s.id, "task": s.task ?? "", "step": s.step ?? ""], at: at)
            s.since = at
            s.on = true
            x.study = s
        case "finish":
            Waiting.add("studyEnd", at: at)
            if s.on { x.studied += max(0, at - s.since) }
            x.study = nil
        default: return
        }
        Snapshot.write(x)
        await Live.show(x)
        await ring(x.study.flatMap { $0.on ? nil : x.breaks } ?? [], from: at)
    }

    static func ten() async {
        guard var x = Snapshot.read()?.seen(at: Date()), let ten = x.ten else { return }
        Waiting.add("tenDone", ["end": String(Int(ten.end))])
        x.ten = nil
        Snapshot.write(x)
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["ten"])
        await Live.show(x)
    }

    /// The break reminders, under the same names bridge.js uses, so they never come twice.
    private static func ring(_ minutes: [Double], from start: Double) async {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [3, 5, 10, 15, 30].map { "break-\($0)" })
        for n in minutes {
            let at = start + n * 6e4
            let wait = at / 1000 - Date().timeIntervalSince1970
            guard wait > 3 else { continue }
            let content = UNMutableNotificationContent()
            content.title = "Orbit"
            content.body = "\(Int(n)) minutes into your break."
            content.sound = .default
            content.threadIdentifier = "break"
            content.userInfo = ["at": at]
            try? await center.add(UNNotificationRequest(identifier: "break-\(Int(n))", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
    }
}

// Run in the app, in the background, which is also what lets them change the timer in the Dynamic Island.
@available(iOS 17.0, *)
struct TookIt: LiveActivityIntent {
    static var title: LocalizedStringResource = "Log a dose"
    static var isDiscoverable = false
    @Parameter(title: "What") var what: String
    init() {}
    init(_ what: String) { self.what = what }
    func perform() async throws -> some IntentResult { await Act.took([what]); return .result() }
}

@available(iOS 17.0, *)
struct StudyButton: LiveActivityIntent {
    static var title: LocalizedStringResource = "Change the study timer"
    static var isDiscoverable = false
    @Parameter(title: "What") var what: String
    init() {}
    init(_ what: String) { self.what = what }
    func perform() async throws -> some IntentResult { await Act.study(what); return .result() }
}

@available(iOS 17.0, *)
struct TenDone: LiveActivityIntent {
    static var title: LocalizedStringResource = "Finish the 10-minute timer"
    static var isDiscoverable = false
    init() {}
    func perform() async throws -> some IntentResult { await Act.ten(); return .result() }
}

// What the Dynamic Island and the Lock Screen can show: the study timer, the 10-minute timer and what is next.
@available(iOS 16.2, *)
struct StudyAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable { var study: Snapshot.Study }
}

@available(iOS 16.2, *)
struct TenAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable { var ten: Snapshot.Ten }
}

@available(iOS 16.2, *)
struct NextAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var event: Snapshot.Event
        var when: String
    }
}

/// Live Activities need iOS 16.2. Older ones skip all of this.
enum Live {
    static func show(_ x: Snapshot?) async { if #available(iOS 16.2, *) { await put(x) } }

    @available(iOS 16.2, *)
    private static func put(_ x: Snapshot?) async {
        await keep(StudyAttributes(), (x?.study).map { .init(study: $0) }, stale: Date(ms: (x?.study?.since ?? 0) + 288e5))
        let ten = x?.ten.flatMap { $0.end > Shared.now ? $0 : nil }
        await keep(TenAttributes(), ten.map { .init(ten: $0) }, stale: Date(ms: ten?.end ?? 0))
        await next(x)
    }

    /// The next event with a place, from an hour before until 15 minutes in. iOS only lets it start while Orbit is open,
    /// or from the Show next class action, which looks further ahead. Swiped away, it stays away.
    static func next(_ x: Snapshot?, ahead: Double = 36e5, again: Bool = false) async { if #available(iOS 16.2, *) { await event(x, ahead: ahead, again: again) } }

    @available(iOS 16.2, *)
    private static func event(_ x: Snapshot?, ahead: Double, again: Bool) async {
        let now = Shared.now, kept = "next-shown"
        let open = (x?.events ?? []).filter { $0.loc != nil && $0.s + 9e5 > now }
        let mine = Activity<NextAttributes>.activities.first { $0.activityState == .active || $0.activityState == .stale }?.content.state.event
        let event = open.first { $0.s - now <= ahead } ?? mine.flatMap { m in open.first { $0.n == m.n && $0.s == m.s } }
        guard let x, let event else {
            await keep(NextAttributes(), nil, stale: .now)
            return
        }
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.dateFormat = x.h24 ? "HH:mm" : "h:mm a"
        let when = "\(clock.string(from: Date(ms: event.s))) to \(clock.string(from: Date(ms: event.e)))", key = "\(event.n) \(event.s)"
        let fresh = again || UserDefaults.standard.string(forKey: kept) != key
        if await keep(NextAttributes(), .init(event: event, when: when), stale: Date(ms: event.s), start: fresh) { UserDefaults.standard.set(key, forKey: kept) }
    }

    /// One of each kind at most. Says whether it shows now.
    @available(iOS 16.2, *)
    @discardableResult
    private static func keep<A: ActivityAttributes>(_ attributes: A, _ state: A.ContentState?, stale: Date, start: Bool = true) async -> Bool {
        let all = Activity<A>.activities
        guard let state else {
            for one in all { await one.end(nil, dismissalPolicy: .immediate) }
            return false
        }
        let content = ActivityContent(state: state, staleDate: stale)
        if let mine = all.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
            if mine.content.state != state { await mine.update(content) }
            for one in all where one.id != mine.id { await one.end(nil, dismissalPolicy: .immediate) }
            return true
        }
        guard start, ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
        return (try? Activity.request(attributes: attributes, content: content, pushType: nil)) != nil
    }
}
