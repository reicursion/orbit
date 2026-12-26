import Foundation
import HealthKit

/// Reads sleep, workouts and weight. Orbit's own readHealth() turns the lines into days, as it does for the shortcut.
final class Health {
    static let shared = Health()
    private let store = HKHealthStore()
    private let sleep = HKCategoryType(.sleepAnalysis), weight = HKQuantityType(.bodyMass), energy = HKQuantityType(.activeEnergyBurned)

    struct Trouble: LocalizedError {
        let errorDescription: String?
        init(_ text: String) { errorDescription = text }
    }

    func ask() async throws {
        guard HKHealthStore.isHealthDataAvailable() else { throw Trouble("This device doesn't have Apple Health.") }
        // iOS never says whether reading was allowed, so an empty answer can also mean "not allowed".
        try await store.requestAuthorization(toShare: [], read: [sleep, weight, energy, HKObjectType.workoutType()])
    }

    func read(days: Int, zone: String) async throws -> [String: Any] {
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.timeZone = TimeZone(identifier: zone) ?? .current
        clock.dateFormat = "yyyy-MM-dd HH:mm"
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = clock.timeZone
        // From the middle of a day, so the oldest night isn't cut in half.
        let now = Date(), first = calendar.date(byAdding: .day, value: -min(max(days, 1), 90), to: now) ?? now
        let start = calendar.date(bySettingHour: 17, minute: 0, second: 0, of: first) ?? first
        let span = HKQuery.predicateForSamples(withStart: start, end: now, options: .strictStartDate)

        let nights = try await HKSampleQueryDescriptor(predicates: [.categorySample(type: sleep, predicate: span)], sortDescriptors: [SortDescriptor(\.startDate)]).result(for: store)
        let weights = try await HKSampleQueryDescriptor(predicates: [.quantitySample(type: weight, predicate: span)], sortDescriptors: [SortDescriptor(\.startDate)]).result(for: store)
        let workouts = try await HKSampleQueryDescriptor(predicates: [.workout(span)], sortDescriptors: [SortDescriptor(\.startDate)]).result(for: store)

        let kilo = HKUnit.gramUnit(with: .kilo)
        return [
            "at": now.timeIntervalSince1970 * 1000,
            "sleep": nights.map { "\(clock.string(from: $0.startDate)) | \(clock.string(from: $0.endDate)) | \(Self.stage($0.value))" }.joined(separator: "\n"),
            "weight": weights.map { "\(clock.string(from: $0.startDate)) | \(String(format: "%.2f", $0.quantity.doubleValue(for: kilo))) | kg" }.joined(separator: "\n"),
            "workouts": workouts.map { workout in
                let burned = workout.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie())
                return "\(clock.string(from: workout.startDate)) | \(Self.name(workout.workoutActivityType))" + (burned.map { " | \(Int($0.rounded())) kcal" } ?? "")
            }.joined(separator: "\n"),
        ]
    }

    private static func stage(_ value: Int) -> String {
        switch HKCategoryValueSleepAnalysis(rawValue: value) {
        case .inBed: return "In Bed"
        case .awake: return "Awake"
        case .asleepCore: return "Core"
        case .asleepDeep: return "Deep"
        case .asleepREM: return "REM"
        default: return "Asleep"
        }
    }

    /// Words that readHealth() knows. Anything else is left out there.
    private static func name(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .cardioDance, .socialDance, .barre: return "Dance"
        case .yoga: return "Yoga"
        case .traditionalStrengthTraining, .functionalStrengthTraining: return "Strength Training"
        case .coreTraining: return "Core Training"
        case .crossTraining: return "Cross Training"
        case .running: return "Running"
        case .walking: return "Walking"
        case .hiking: return "Hiking"
        case .cycling, .handCycling: return "Cycling"
        case .swimming: return "Swimming"
        case .rowing: return "Rowing"
        case .elliptical: return "Elliptical"
        case .stairs, .stairClimbing: return "Stairs"
        case .stepTraining: return "Step Training"
        case .jumpRope: return "Jump Rope"
        case .highIntensityIntervalTraining: return "Interval Training"
        case .mixedCardio: return "Cardio"
        case .boxing, .kickboxing: return "Boxing"
        case .skatingSports: return "Skating"
        default: return "Other"
        }
    }
}
