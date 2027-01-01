import Foundation
import HealthKit

/// Reads sleep, workouts and weight, and syncs the period if that is turned on. Orbit's own readHealth() turns the lines into days, as it does for the shortcut.
final class Health {
    static let shared = Health()
    private let store = HKHealthStore()
    private let sleep = HKCategoryType(.sleepAnalysis), weight = HKQuantityType(.bodyMass), energy = HKQuantityType(.activeEnergyBurned)
    private let flow = HKCategoryType(.menstrualFlow), spotting = HKCategoryType(.intermenstrualBleeding)

    struct Trouble: LocalizedError {
        let errorDescription: String?
        init(_ text: String) { errorDescription = text }
    }

    func ask(period: Bool) async throws {
        guard HKHealthStore.isHealthDataAvailable() else { throw Trouble("This device doesn't have Apple Health.") }
        // iOS never says whether reading was allowed, so an empty answer can also mean "not allowed".
        try await store.requestAuthorization(toShare: period ? [flow, spotting] : [], read: Set([sleep, weight, energy, HKObjectType.workoutType()] + (period ? [flow, spotting] : [])))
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
                let burned = burned(workout)
                return "\(clock.string(from: workout.startDate)) | \(Self.name(workout.workoutActivityType))" + (burned.map { " | \(Int($0.rounded())) kcal" } ?? "")
            }.joined(separator: "\n"),
        ]
    }

    // MARK: Period. Health keeps it by calendar date, so the date is the one where it was logged.

    private static let words: [HKCategoryValueMenstrualFlow: String] = [.unspecified: "some", .light: "light", .medium: "medium", .heavy: "heavy"]
    private static let order = ["spot", "some", "light", "medium", "heavy"]

    private static let dates: DateFormatter = {
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.dateFormat = "yyyy-MM-dd"
        return clock
    }()

    /// The dates a sample is about. Some apps save several days as one.
    private static func days(of sample: HKSample) -> [String] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = (sample.metadata?[HKMetadataKeyTimeZone] as? String).flatMap { TimeZone(identifier: $0) } ?? .current
        dates.timeZone = calendar.timeZone
        let last = max(sample.startDate, sample.endDate.addingTimeInterval(-1)) // an end at midnight is still the day before
        var out: [String] = [], day = calendar.startOfDay(for: sample.startDate)
        while day <= last, out.count < 14 {
            out.append(dates.string(from: day))
            day = calendar.date(byAdding: .day, value: 1, to: day) ?? .distantFuture
        }
        return out
    }

    private func word(_ sample: HKCategorySample) -> String? {
        sample.categoryType == spotting ? "spot" : HKCategoryValueMenstrualFlow(rawValue: sample.value).flatMap { Self.words[$0] }
    }

    private func mine(_ sample: HKSample) -> Bool { sample.sourceRevision.source.bundleIdentifier == HKSource.default().bundleIdentifier }

    private func periods(from start: Date, to end: Date) async throws -> [HKCategorySample] {
        let span = HKQuery.predicateForSamples(withStart: start, end: end)
        return try await HKSampleQueryDescriptor(predicates: [.categorySample(type: flow, predicate: span), .categorySample(type: spotting, predicate: span)], sortDescriptors: [SortDescriptor(\.startDate)]).result(for: store)
    }

    /// What other apps and Health itself know, one value a date. Orbit's own entries are left out.
    func readPeriod() async throws -> [[String: String]] {
        let now = Date()
        var best: [String: String] = [:]
        for sample in try await periods(from: now.addingTimeInterval(-730 * 864e2), to: now) where !mine(sample) {
            guard let word = word(sample) else { continue }
            for day in Self.days(of: sample) where Self.order.firstIndex(of: word)! > Self.order.firstIndex(of: best[day] ?? "") ?? -1 { best[day] = word }
        }
        return best.sorted { $0.key < $1.key }.map { ["d": $0.key, "v": $0.value] }
    }

    /// Makes Orbit's own entries between two dates match `days`. A date where another app has an entry stays as it is.
    func savePeriod(_ days: [[String: Any]], from first: String, to last: String) async throws {
        guard store.authorizationStatus(for: flow) == .sharingAuthorized, store.authorizationStatus(for: spotting) == .sharingAuthorized else {
            throw Trouble("Orbit isn't allowed to save your period. In Health, tap your picture, then Apps, then Orbit.")
        }
        Self.dates.timeZone = .current
        guard let start = Self.dates.date(from: first), let end = Self.dates.date(from: last)?.addingTimeInterval(864e2) else { throw Trouble("The dates didn't arrive.") }
        var want: [String: (word: String, first: Bool)] = [:]
        for day in days { if let d = day["d"] as? String, let v = day["v"] as? String, Self.order.contains(v) { want[d] = (v, day["first"] as? Bool ?? false) } }
        let all = try await periods(from: start, to: end)
        for sample in all where !mine(sample) && word(sample) != nil { Self.days(of: sample).forEach { want[$0] = nil } }
        var old: [HKSample] = []
        for sample in all where mine(sample) {
            let day = Self.days(of: sample).first ?? "", begins = sample.metadata?[HKMetadataKeyMenstrualCycleStart] as? Bool ?? false
            if let one = want[day], one.word == word(sample), one.word == "spot" || one.first == begins { want[day] = nil } else { old.append(sample) }
        }
        Self.dates.timeZone = .current
        let new = want.compactMap { day, one -> HKCategorySample? in
            guard let noon = Self.dates.date(from: day).map({ min($0.addingTimeInterval(12 * 36e2), Date()) }) else { return nil } // never later than now
            var about: [String: Any] = [HKMetadataKeyTimeZone: TimeZone.current.identifier, HKMetadataKeyWasUserEntered: true]
            guard one.word != "spot" else { return HKCategorySample(type: spotting, value: HKCategoryValue.notApplicable.rawValue, start: noon, end: noon, metadata: about) }
            about[HKMetadataKeyMenstrualCycleStart] = one.first
            let value = Self.words.first { $0.value == one.word }?.key ?? .unspecified
            return HKCategorySample(type: flow, value: value.rawValue, start: noon, end: noon, metadata: about)
        }
        if !new.isEmpty { try await store.save(new) } // the new ones first, so nothing is lost if one of the two fails
        if !old.isEmpty { try await store.delete(old) }
    }

    private func burned(_ workout: HKWorkout) -> Double? {
        if #available(iOS 16.0, *) { return workout.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie()) }
        return workout.totalEnergyBurned?.doubleValue(for: .kilocalorie())
    }

    private static func stage(_ value: Int) -> String {
        // Sleep stages came with iOS 16. Older ones only know in bed, asleep and awake.
        if #available(iOS 16.0, *) {
            switch HKCategoryValueSleepAnalysis(rawValue: value) {
            case .asleepCore: return "Core"
            case .asleepDeep: return "Deep"
            case .asleepREM: return "REM"
            default: break
            }
        }
        switch HKCategoryValueSleepAnalysis(rawValue: value) {
        case .inBed: return "In Bed"
        case .awake: return "Awake"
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
