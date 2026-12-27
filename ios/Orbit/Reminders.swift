import UIKit
import UserNotifications

/// Puts the list that bridge.js works out into iOS, so reminders come even when Orbit is closed.
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    private let center = UNUserNotificationCenter.current()
    @MainActor private var turn = 0

    func begin() {
        center.delegate = self
        let taken = UNNotificationAction(identifier: "taken", title: "Taken", options: []) // saved without opening Orbit
        let both = UNNotificationAction(identifier: "taken", title: "Took both", options: [])
        let meds = UNNotificationAction(identifier: "meds", title: "Only daily meds", options: [])
        center.setNotificationCategories([
            UNNotificationCategory(identifier: "dose", actions: [taken], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: "doses", actions: [both, meds], intentIdentifiers: [], options: [])
        ])
    }

    func ask() async -> String {
        _ = try? await center.requestAuthorization(options: [.alert, .sound])
        return await status()
    }

    func status() async -> String {
        let now = await center.notificationSettings()
        switch now.authorizationStatus {
        case .notDetermined: return "unknown"
        case .denied: return "denied"
        default: return now.alertSetting == .disabled && now.lockScreenSetting == .disabled ? "denied" : "granted"
        }
    }

    /// Shows one in 5 seconds, to see whether iOS lets them through.
    func test() async -> Bool {
        let content = UNMutableNotificationContent()
        content.title = "Orbit"
        content.body = "Reminders work on this device."
        content.sound = .default
        content.threadIdentifier = "test"
        do {
            try await center.add(UNNotificationRequest(identifier: "test", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)))
            return true
        } catch { return false }
    }

    /// Changes only what is different, so one that is about to show is never taken back. Answers with what iOS has waiting.
    @MainActor
    func replace(with list: [[String: Any]], done: [String]) async -> [String: Any] {
        guard !Waiting.any else { return await waiting() } // the page takes those in first, then sends a new list
        turn += 1
        let mine = turn
        let shown = await center.deliveredNotifications()
        center.removeDeliveredNotifications(withIdentifiers: shown.filter { done.contains($0.request.content.threadIdentifier) }.map { $0.request.identifier })
        let keep = Set(list.compactMap { $0["id"] as? String } + ["test"])
        let old = await center.pendingNotificationRequests()
        guard mine == turn else { return await waiting() }
        center.removePendingNotificationRequests(withIdentifiers: old.map { $0.identifier }.filter { !keep.contains($0) })
        for item in list {
            guard mine == turn else { break } // a newer list is already on its way
            guard let id = item["id"] as? String, let kind = item["kind"] as? String, let at = (item["at"] as? NSNumber)?.doubleValue else { continue }
            let wait = at / 1000 - Date().timeIntervalSince1970
            guard wait > 3 else { continue }
            let content = UNMutableNotificationContent()
            content.title = item["title"] as? String ?? "Orbit"
            content.body = item["body"] as? String ?? ""
            content.sound = .default
            content.threadIdentifier = kind
            let also = item["also"] as? [String] ?? []
            content.userInfo = ["at": at, "also": also, "day": item["day"] as? String ?? "", "end": (item["end"] as? NSNumber)?.doubleValue ?? 0]
            if kind == "meds" || kind == "vit" { content.categoryIdentifier = also.isEmpty ? "dose" : "doses" }
            try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
        return await waiting()
    }

    private func waiting() async -> [String: Any] {
        let times = await center.pendingNotificationRequests().compactMap { $0.content.userInfo["at"] as? Double }.sorted()
        return times.isEmpty ? ["n": 0] : ["n": times.count, "at": times[0]]
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // While Orbit is open, it shows and rings for breaks and the 10-minute timer itself.
        let kind = notification.request.content.threadIdentifier
        completionHandler(kind == "break" || kind == "ten" ? [] : [.banner, .list, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let kind = response.notification.request.content.threadIdentifier
        if ["taken", "meds"].contains(response.actionIdentifier) {
            let content = response.notification.request.content
            let kinds = response.actionIdentifier == "meds" ? ["meds"] : Act.about(content)
            let day = (content.userInfo["day"] as? String).flatMap { $0.isEmpty ? nil : $0 }
            let end = content.userInfo["end"] as? Double
            Task {
                await Act.took(kinds, day: day, end: end)
                await MainActor.run { completionHandler() }
            }
            return
        } else if response.actionIdentifier == UNNotificationDefaultActionIdentifier {
            let tab = ["break": "study", "atome": "money", "due": "calendar", "place": "calendar"][kind] ?? "today"
            Waiting.add("open", ["tab": tab])
        }
        completionHandler()
    }
}
