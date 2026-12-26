import UIKit
import UserNotifications

/// Puts the list that bridge.js works out into iOS, so reminders come even when Orbit is closed.
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    private let center = UNUserNotificationCenter.current()

    func begin() {
        center.delegate = self
        let taken = UNNotificationAction(identifier: "taken", title: "Taken", options: [.foreground])
        center.setNotificationCategories([UNNotificationCategory(identifier: "dose", actions: [taken], intentIdentifiers: [], options: [])])
    }

    func ask() async -> String {
        _ = try? await center.requestAuthorization(options: [.alert, .sound])
        return await status()
    }

    func status() async -> String {
        switch await center.notificationSettings().authorizationStatus {
        case .notDetermined: return "unknown"
        case .denied: return "denied"
        default: return "granted"
        }
    }

    func replace(with list: [[String: Any]], done: [String]) async {
        center.removeAllPendingNotificationRequests()
        let shown = await center.deliveredNotifications()
        center.removeDeliveredNotifications(withIdentifiers: shown.filter { done.contains($0.request.content.threadIdentifier) }.map { $0.request.identifier })
        for item in list {
            guard let id = item["id"] as? String, let kind = item["kind"] as? String, let at = item["at"] as? Double else { continue }
            let wait = at / 1000 - Date().timeIntervalSince1970
            guard wait > 1 else { continue }
            let content = UNMutableNotificationContent()
            content.title = item["title"] as? String ?? "Orbit"
            content.body = item["body"] as? String ?? ""
            content.sound = .default
            content.threadIdentifier = kind
            if kind == "meds" || kind == "vit" { content.categoryIdentifier = "dose" }
            try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // While Orbit is open, it shows and rings for breaks and the 10-minute timer itself.
        let kind = notification.request.content.threadIdentifier
        completionHandler(kind == "break" || kind == "ten" ? [] : [.banner, .list, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let kind = response.notification.request.content.threadIdentifier
        if response.actionIdentifier == "taken" {
            Waiting.add(kind)
        } else {
            let tab = ["break": "study", "atome": "money", "due": "calendar"][kind] ?? "today"
            Waiting.add("open", ["tab": tab])
        }
        completionHandler()
    }
}
