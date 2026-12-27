import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

@main
struct OrbitWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        MedsWidget()
        NextWidget()
        StudyWidget()
        StudyActivity()
        TenActivity()
        NextActivity()
    }
}

// MARK: Looks

extension Color {
    init(hex: String) {
        let n = UInt64(hex.dropFirst(), radix: 16) ?? 0xE6B3C0
        self.init(red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }

    init(light: String, dark: String) {
        self.init(uiColor: UIColor { UIColor(Color(hex: $0.userInterfaceStyle == .dark ? dark : light)) })
    }

    /// A subject's own color, lighter where the background is dark.
    static func subject(_ hex: String?, light lighter: Bool) -> Color {
        let base = hex ?? "#e6b3c0"
        guard lighter else { return Color(hex: base) }
        let n = UInt64(base.dropFirst(), radix: 16) ?? 0xE6B3C0
        let up = { (v: UInt64) in Double(v & 255) / 255 * 0.65 + 0.35 }
        return Color(red: up(n >> 16), green: up(n >> 8), blue: up(n))
    }

    static let paper = Color(light: "#ffffff", dark: "#191919")
    static let ink = Color(light: "#37352f", dark: "#e6e5e2")
    static let dim = Color(light: "#6f6e69", dark: "#a3a29d")
    static let soft = Color(light: "#f1f1ef", dark: "#2c2c2b")
    static let tint = Color(light: "#faeef1", dark: "#33242a")
    static let rose = Color(hex: "#e6b3c0")
    static let onRose = Color(hex: "#1f1d1a")
    static let blue = Color(light: "#337ea9", dark: "#7db1d3")
    static let green = Color(light: "#448361", dark: "#7fb596")
    static let orange = Color(light: "#b85f14", dark: "#dfa06a")
    static let pink = Color(light: "#a8446b", dark: "#dd93ae")
}

func mono(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font { .system(size: size, weight: weight, design: .monospaced) }

struct Dot: View {
    let color: String?
    var size: CGFloat = 12
    var onBlack = false
    @Environment(\.colorScheme) private var scheme
    var body: some View { Circle().fill(Color.subject(color, light: onBlack || scheme == .dark)).frame(width: size, height: size) }
}

struct Head: View {
    let icon: String
    let text: String
    let color: Color
    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon).font(.system(size: 13, weight: .semibold)).foregroundStyle(color)
            Text(text).font(mono(13)).foregroundStyle(Color.ink).lineLimit(1)
        }
    }
}

/// Looks like Orbit's buttons.
struct Press: ButtonStyle {
    var back = Color.rose
    var front = Color.onRose
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(mono(13)).foregroundStyle(front).frame(maxWidth: .infinity, minHeight: 36).background(back, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
    }
}

struct Words {
    let x: Snapshot
    let now: Date

    func time(_ ms: Double) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = x.h24 ? "HH:mm" : "h:mm a"
        return f.string(from: Date(ms: ms))
    }

    func clock(_ hm: String) -> String { // "13:00" as saved
        guard !x.h24, let h = Int(hm.prefix(2)) else { return hm }
        return "\((h + 11) % 12 + 1):\(hm.suffix(2)) \(h < 12 ? "AM" : "PM")"
    }

    func day(_ date: Date) -> String {
        let c = Calendar.current
        let n = c.dateComponents([.day], from: c.startOfDay(for: now), to: c.startOfDay(for: date)).day ?? 0
        if n < 0 { return "Late" }
        if n == 0 { return "Today" }
        if n == 1 { return "Tomorrow" }
        return date.formatted(n < 7 ? .dateTime.weekday(.abbreviated) : .dateTime.month(.abbreviated).day())
    }

    private func date(_ d: String) -> Date? { // "2027-01-18" as saved
        let p = d.split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? Calendar.current.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) : nil
    }

    func due(_ d: String) -> String { date(d).map { day($0) } ?? "" }

    private func daysTo(_ d: String) -> Int? {
        let c = Calendar.current
        return date(d).flatMap { c.dateComponents([.day], from: c.startOfDay(for: now), to: c.startOfDay(for: $0)).day }
    }

    /// The countdowns still ahead, soonest first.
    var counts: [Snapshot.Count] { (x.counts ?? []).filter { (daysTo($0.d) ?? -1) >= 0 } }

    /// The second countdown is today or tomorrow, so it goes before the deadlines.
    var twoSoon: Bool { counts.count > 1 && (daysTo(counts[1].d) ?? 9) < 2 }

    func left(_ one: Snapshot.Count) -> String {
        guard let n = daysTo(one.d) else { return "" }
        return n == 0 ? "Today" + (one.tm.map { " " + clock($0) } ?? "") : n == 1 ? "Tomorrow" : "\(n) days"
    }

    func length(_ ms: Double) -> String {
        let m = Int(ms / 6e4)
        return m < 60 ? "\(m)m" : "\(m / 60)h \(m % 60)m"
    }

    func span(_ e: Snapshot.Event) -> String {
        let when = day(Date(ms: e.s))
        return (when == "Today" || e.s <= now.timeIntervalSince1970 * 1000 ? "" : when + " ") + "\(time(e.s)) to \(time(e.e))"
    }

    /// The one that is on now, until 15 minutes in, and otherwise the next.
    var next: Snapshot.Event? {
        let t = now.timeIntervalSince1970 * 1000
        let left = x.events.filter { $0.e > t }
        return left.first { $0.s + 9e5 > t } ?? left.first
    }
}

// MARK: Timeline

struct Moment: TimelineEntry {
    let date: Date
    let x: Snapshot?
}

struct Source: TimelineProvider {
    static let sample: Snapshot = {
        let now = Shared.now
        return Snapshot(until: now + 432e5, meds: .init(how: "Taken", at: now - 36e5, due: "12:00"), vit: .init(how: nil, at: nil, due: "12:00"), adhd: nil,
                        events: [.init(n: "Statistics", s: now + 144e4, e: now + 684e4, loc: "B204", c: "#448361")],
                        due: [.init(n: "Essay draft", d: "2027-01-10", c: "#448361")], study: nil, ten: nil, counts: [.init(n: "Midterms", d: "2027-01-18", tm: nil, c: "#448361")], studied: 672e4, h24: true)
    }()

    func placeholder(in context: Context) -> Moment { Moment(date: .now, x: Self.sample) }
    func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
        completion(Moment(date: .now, x: context.isPreview ? Self.sample : Snapshot.read()?.seen(at: .now)))
    }

    /// One picture for each moment something changes by itself: a class starts or ends, or Orbit's day starts over.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
        let now = Date(), x = Snapshot.read()
        var times: Set<Date> = [now]
        if let x {
            let seen = x.seen(at: now)
            times.insert(Date(ms: seen.until))
            times.insert(Calendar.current.startOfDay(for: now.addingTimeInterval(864e2)))
            for e in x.events { times.formUnion([Date(ms: e.s + 9e5), Date(ms: e.e)]) }
        }
        let list = times.filter { $0 >= now }.sorted().prefix(30).map { Moment(date: $0, x: x?.seen(at: $0)) }
        completion(Timeline(entries: list, policy: .after(now.addingTimeInterval(6 * 36e2))))
    }
}

/// Before Orbit has been opened once with this version.
struct Empty: View {
    var body: some View { Text("Open Orbit once").font(mono(13)).foregroundStyle(Color.dim).multilineTextAlignment(.center) }
}

/// For a widget whose feature is turned off in Orbit.
struct Off: View {
    var body: some View { Text("Turned off in Orbit").font(mono(13)).foregroundStyle(Color.dim).multilineTextAlignment(.center) }
}

func link(_ what: String) -> URL { URL(string: "hello-orbit://\(what)")! }

// MARK: Daily meds

struct MedsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "meds", provider: Source()) { m in
            MedsView(m: m).containerBackground(Color.paper, for: .widget).widgetURL(link("open/today"))
        }
        .configurationDisplayName("Daily meds")
        .description("Log your meds and vitamins without opening Orbit.")
        .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

struct MedsView: View {
    let m: Moment
    @Environment(\.widgetFamily) private var family

    var body: some View {
        if family == .accessoryCircular { round } else if let x = m.x, !x.has("meds") { Off() } else if let x = m.x { small(x, Words(x: x, now: m.date)) } else { Empty() }
    }

    // On the Lock Screen it's only an icon, without the word.
    private var round: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 2) {
                Image(systemName: "pills.fill").font(.system(size: 18))
                if let x = m.x, x.has("meds") { Image(systemName: x.meds.how == nil ? "circle" : "checkmark").font(.system(size: 13, weight: .bold)) }
            }
        }
        .accessibilityElement()
        .accessibilityLabel(m.x?.has("meds") == false ? "Turned off in Orbit" : m.x?.meds.how == nil ? "Not logged yet" : "Logged")
    }

    private func small(_ x: Snapshot, _ w: Words) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Head(icon: "pills", text: "Daily meds", color: .blue)
            Spacer(minLength: 4)
            if let how = x.meds.how {
                HStack(spacing: 6) {
                    if how != "Skipped" { Image(systemName: "checkmark").foregroundStyle(Color.green) }
                    Text(how).foregroundStyle(Color.ink)
                }
                .font(mono(20))
                Text(x.meds.at.map { w.time($0) } ?? "Today").font(mono(12, .regular)).foregroundStyle(Color.dim)
            } else {
                Text("Not yet").font(mono(20)).foregroundStyle(Color.ink)
                Text(x.meds.due.map { "Reminder at \(w.clock($0))" } ?? "Today").font(mono(12, .regular)).foregroundStyle(Color.dim).lineLimit(1).minimumScaleFactor(0.8)
            }
            Spacer(minLength: 4)
            if x.meds.how == nil {
                Button(intent: TookIt("meds")) { Text("Taken") }.buttonStyle(Press())
            } else if x.vit.how == nil && x.has("vit") {
                Button(intent: TookIt("vit")) { Text("Vitamins") }.buttonStyle(Press(back: .soft, front: .ink)).accessibilityLabel("Log vitamins as taken")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: Next class

struct NextWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "next", provider: Source()) { m in
            NextView(m: m).containerBackground(Color.paper, for: .widget).widgetURL(link("open/calendar"))
        }
        .configurationDisplayName("Next class")
        .description("What is next in your calendar, and the room.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}

struct NextView: View {
    let m: Moment
    @Environment(\.widgetFamily) private var family

    var body: some View {
        if let x = m.x {
            let w = Words(x: x, now: m.date)
            if let e = w.next { shown(e, w) } else { Text(x.has("calendar") ? "Nothing next" : "Turned off in Orbit").font(family == .accessoryInline ? .body : mono(14)).foregroundStyle(Color.dim) }
        } else { Empty() }
    }

    @ViewBuilder private func shown(_ e: Snapshot.Event, _ w: Words) -> some View {
        switch family {
        case .accessoryInline:
            Text([w.time(e.s), e.loc.map(room) ?? e.n].joined(separator: " "))
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text(e.n).font(mono(13)).lineLimit(1)
                if let loc = e.loc { Label(room(loc), systemImage: "mappin").font(mono(16, .bold)).lineLimit(1).minimumScaleFactor(0.7) }
                Text(w.span(e)).font(mono(12, .medium)).lineLimit(1).minimumScaleFactor(0.7)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        default:
            VStack(alignment: .leading, spacing: 0) {
                Named(e: e, size: 13)
                Spacer(minLength: 4)
                if let loc = e.loc { Place(loc: loc, size: 20) }
                Spacer(minLength: 4)
                Text("\(w.time(e.s)) to \(w.time(e.e))").font(mono(14)).lineLimit(1).minimumScaleFactor(0.7)
                Text(e.s <= m.date.timeIntervalSince1970 * 1000 ? "Now" : w.day(Date(ms: e.s))).font(mono(12, .regular)).foregroundStyle(Color.dim)
            }
            .foregroundStyle(Color.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// From a long address only the part with the room, so that is never what gets cut off.
func room(_ loc: String) -> String {
    guard loc.count > 16 else { return loc }
    let parts = loc.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }
    let like = { (part: String, pattern: String) in part.count <= 24 && part.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil }
    if let first = parts.first, like(first, #"^\d{1,4}[a-z]?$"#) { return "Room " + first } // further on, a number alone is a postcode
    return parts.first { like($0, #"\b(room|rm|lab|studio|classroom)\b.*\d|^[a-z]{1,4}[- ]?\d{2,4}[a-z]?$|^\d{1,4}[a-z]$"#) } ?? loc
}

/// The whole name of an event. It goes on to the next line before it gets smaller.
struct Named: View {
    let e: Snapshot.Event
    let size: CGFloat
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 7) {
            Dot(color: e.c).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 }
            Text(e.n).font(mono(size)).lineLimit(3).minimumScaleFactor(0.75)
        }
        .layoutPriority(1)
    }
}

/// Beside the camera there is room for about 50 points, after 8 that it covers, so "Room B204" is only "B204" there.
func short(_ loc: String) -> String {
    let all = room(loc)
    return all.lowercased().hasPrefix("room ") ? String(all.dropFirst(5)) : all
}

struct Place: View {
    let loc: String
    let size: CGFloat
    var body: some View {
        HStack(spacing: 5) {
            Image(systemName: "mappin").font(.system(size: size * 0.7, weight: .semibold))
            Text(room(loc)).font(mono(size)).lineLimit(2).minimumScaleFactor(0.45)
        }
        .foregroundStyle(Color.ink)
    }
}

// MARK: Study

struct StudyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "study", provider: Source()) { m in
            StudyView(m: m).containerBackground(m.x?.study == nil ? Color.paper : Color.tint, for: .widget).widgetURL(link("studyOpen"))
        }
        .configurationDisplayName("Study timer")
        .description("Pause and finish without opening Orbit.")
        .supportedFamilies([.systemSmall])
    }
}

struct StudyView: View {
    let m: Moment
    var body: some View {
        if let x = m.x, x.study == nil, !x.has("study") { Off() } else if let x = m.x {
            VStack(alignment: .leading, spacing: 0) {
                if let s = x.study {
                    HStack(spacing: 7) {
                        Dot(color: s.c, size: 14)
                        Text(s.n).font(mono(13)).lineLimit(2).minimumScaleFactor(0.75)
                    }
                    Spacer(minLength: 4)
                    Clock(s: s).font(mono(26)).lineLimit(1).minimumScaleFactor(0.6)
                    Text(s.on ? s.what ?? "Studying" : "On a break").font(mono(11, .regular)).foregroundStyle(Color.dim).lineLimit(2).minimumScaleFactor(0.75)
                    Spacer(minLength: 4)
                    HStack(spacing: 8) {
                        Button(intent: StudyButton(s.on ? "pause" : "resume")) { Text(s.on ? "Pause" : "Resume") }.buttonStyle(Press())
                        Button(intent: StudyButton("finish")) { Image(systemName: "checkmark") }.buttonStyle(Press(back: .paper, front: .ink)).frame(width: 40).accessibilityLabel("Finish")
                    }
                } else {
                    Head(icon: "book", text: "Study", color: .blue)
                    Spacer(minLength: 4)
                    Text(Words(x: x, now: m.date).length(x.studied)).font(mono(24)).lineLimit(1).minimumScaleFactor(0.7)
                    Text("Studied today").font(mono(12, .regular)).foregroundStyle(Color.dim)
                    Spacer(minLength: 4)
                    // A small widget opens Orbit wherever it's tapped.
                    Label("Start", systemImage: "play").font(mono(13)).foregroundStyle(Color.onRose).frame(maxWidth: .infinity, minHeight: 36).background(Color.rose, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                }
            }
            .foregroundStyle(Color.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
        } else { Empty() }
    }
}

/// Counts by itself. On a break it counts the break.
struct Clock: View {
    let s: Snapshot.Study
    var body: some View {
        let from = s.on ? s.start : Date(ms: s.since)
        Text(timerInterval: from...from.addingTimeInterval(24 * 36e2), countsDown: false).monospacedDigit()
    }
}

// MARK: Today

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "today", provider: Source()) { m in
            TodayView(m: m).containerBackground(Color.paper, for: .widget).widgetURL(link("open/today"))
        }
        .configurationDisplayName("Today")
        .description("Meds, the study timer, your next class and its room, and quick add.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct TodayView: View {
    let m: Moment
    @Environment(\.widgetFamily) private var family

    var body: some View {
        if let x = m.x {
            let w = Words(x: x, now: m.date)
            Group { if family == .systemLarge { large(x, w) } else { medium(x, w) } }.foregroundStyle(Color.ink)
        } else { Empty() }
    }

    private func dose(_ icon: String, _ color: Color, _ name: String, _ kind: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: icon).font(.system(size: 14)).foregroundStyle(color).frame(width: 18)
            Text(name).font(mono(13, .medium)).lineLimit(1)
            Spacer(minLength: 2)
            Button(intent: TookIt(kind)) { Text("Taken") }.buttonStyle(Press()).frame(width: 68).accessibilityLabel("Log \(name.lowercased()) as taken")
        }
        .frame(minHeight: 38)
    }

    private func medium(_ x: Snapshot, _ w: Words) -> some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                Head(icon: "sun.max", text: "Today", color: .orange)
                Spacer(minLength: 0)
                let meds = x.has("meds"), vit = x.has("vit")
                if meds && x.meds.how == nil { dose("pills", .blue, "Meds", "meds") }
                if vit && x.vit.how == nil { dose("leaf", .green, "Vitamins", "vit") }
                if !meds && !vit {
                    if let one = w.counts.first {
                        Text(one.n).font(mono(13, .medium)).lineLimit(3).minimumScaleFactor(0.75)
                        Text(w.left(one)).font(mono(16))
                        Spacer(minLength: 0)
                    }
                } else if (!meds || x.meds.how != nil) && (!vit || x.vit.how != nil) {
                    Label(meds && vit ? "Meds and vitamins logged" : meds ? "Meds logged" : "Vitamins logged", systemImage: "checkmark").labelStyle(Tight()).font(mono(12, .regular)).foregroundStyle(Color.dim).lineLimit(2)
                    Spacer(minLength: 0)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Rectangle().fill(Color.soft).frame(width: 1)
            VStack(alignment: .leading, spacing: 2) {
                if let e = w.next {
                    Named(e: e, size: 13)
                    if let loc = e.loc { Place(loc: loc, size: 13) }
                    Text(w.span(e)).font(mono(11, .regular)).foregroundStyle(Color.dim).lineLimit(2).minimumScaleFactor(0.8)
                } else if x.has("calendar") { Text("Nothing next").font(mono(12, .regular)).foregroundStyle(Color.dim) }
                Spacer(minLength: 2)
                // Opens Orbit with the Catch it bar ready.
                Link(destination: link("catch")) { Label("Add", systemImage: "plus").font(mono(13)).frame(maxWidth: .infinity, minHeight: 36).background(Color.soft, in: RoundedRectangle(cornerRadius: 11, style: .continuous)) }
            }
            .frame(width: 124, alignment: .leading)
        }
    }

    /// ADHD meds are as needed, so after one is logged the plus adds another.
    private func adhd(_ at: Double?, _ w: Words) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "bolt").font(.system(size: 14)).foregroundStyle(Color.orange).frame(width: 18)
            Text("ADHD meds").font(mono(13, .medium)).lineLimit(1)
            Spacer(minLength: 2)
            if let at {
                Label(w.time(at), systemImage: "checkmark").labelStyle(Tight()).font(mono(12, .regular)).foregroundStyle(Color.dim)
                Button(intent: TookIt("adhd")) { Image(systemName: "plus") }.buttonStyle(Press(back: .soft, front: .ink)).frame(width: 40).accessibilityLabel("Log another ADHD dose")
            } else {
                Button(intent: TookIt("adhd")) { Text("Taken") }.buttonStyle(Press()).frame(width: 68).accessibilityLabel("Log ADHD meds as taken")
            }
        }
        .frame(minHeight: 38)
    }

    private func study(_ x: Snapshot, _ w: Words) -> some View {
        HStack(spacing: 8) {
            if let s = x.study {
                Dot(color: s.c, size: 14).frame(width: 18)
                VStack(alignment: .leading, spacing: 0) {
                    Text(s.n).font(mono(13, .medium)).lineLimit(s.on ? 2 : 1).minimumScaleFactor(0.75)
                    if !s.on { Text("On a break").font(mono(11, .regular)).foregroundStyle(Color.dim).lineLimit(1) }
                }
                Spacer(minLength: 2)
                Clock(s: s).font(mono(14)).multilineTextAlignment(.trailing).lineLimit(1).minimumScaleFactor(0.8).frame(width: 66, alignment: .trailing).foregroundStyle(s.on ? Color.ink : Color.dim)
                Button(intent: StudyButton(s.on ? "pause" : "resume")) { Image(systemName: s.on ? "pause.fill" : "play.fill") }.buttonStyle(Press()).frame(width: 40).accessibilityLabel(s.on ? "Pause" : "Resume")
                Button(intent: StudyButton("finish")) { Image(systemName: "checkmark") }.buttonStyle(Press(back: .soft, front: .ink)).frame(width: 40).accessibilityLabel("Finish")
            } else {
                Image(systemName: "book").font(.system(size: 14)).foregroundStyle(Color.blue).frame(width: 18)
                Text("Study").font(mono(13, .medium))
                Spacer(minLength: 2)
                if x.studied >= 6e4 { Text(w.length(x.studied)).font(mono(12, .regular)).foregroundStyle(Color.dim).accessibilityLabel("Studied today: \(w.length(x.studied))") }
                // Opens Orbit, which starts the subject studied last.
                Link(destination: link("studyOpen")) { Text("Start").font(mono(13)).foregroundStyle(Color.onRose).frame(width: 68, height: 36).background(Color.rose, in: RoundedRectangle(cornerRadius: 11, style: .continuous)) }.accessibilityLabel("Start the study timer")
            }
        }
        .frame(minHeight: 38)
    }

    /// Countdowns and deadlines get the room that is left, the first countdown before the rest. Nothing above them is cut off.
    private func large(_ x: Snapshot, _ w: Words) -> some View {
        let c = w.counts.count, d = x.due.count
        return ViewThatFits(in: .vertical) {
            all(x, w, counts: min(c, 2), due: min(d, 3))
            all(x, w, counts: min(c, 2), due: min(d, 2))
            all(x, w, counts: min(c, 2), due: min(d, 1))
            all(x, w, counts: w.twoSoon ? 2 : min(c, 1), due: w.twoSoon ? 0 : min(d, 2))
            all(x, w, counts: min(c, 1), due: min(d, 1))
            all(x, w, counts: min(c, 1), due: 0)
        }
    }

    private func event(_ w: Words) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            if let e = w.next {
                Named(e: e, size: 14)
                HStack(spacing: 10) {
                    Text(w.span(e)).font(mono(12, .regular)).foregroundStyle(Color.dim).lineLimit(1).fixedSize()
                    Spacer(minLength: 0)
                    if let loc = e.loc { Place(loc: loc, size: 13) }
                }
            } else { Text("Nothing next in your calendar").font(mono(13, .regular)).foregroundStyle(Color.dim) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Color.tint, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func all(_ x: Snapshot, _ w: Words, counts: Int, due: Int) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack {
                Head(icon: "sun.max", text: "Today", color: .orange)
                Spacer()
                Text(m.date.formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day())).font(mono(12, .regular)).foregroundStyle(Color.dim)
            }
            if x.has("calendar") { event(w) }
            VStack(spacing: 2) {
                // Gone once they are logged, and back when Orbit's next day starts.
                if x.has("meds") && x.meds.how == nil { dose("pills", .blue, "Daily meds", "meds") }
                if x.has("vit") && x.vit.how == nil { dose("leaf", .green, "Vitamins", "vit") }
                if x.has("adhd") { adhd(x.adhd, w) }
                if x.has("study") || x.study != nil { study(x, w) }
            }
            if counts > 0 {
                VStack(spacing: 4) {
                    ForEach(w.counts.prefix(counts), id: \.self) { one in
                        Link(destination: link("open/study")) {
                            HStack(spacing: 8) {
                                Group { if let color = one.c { Dot(color: color) } else { Image(systemName: "calendar").font(.system(size: 13)).foregroundStyle(Color.pink) } }.frame(width: 18)
                                Text(one.n).font(mono(13, .medium)).lineLimit(2).minimumScaleFactor(0.75).multilineTextAlignment(.leading)
                                Spacer(minLength: 6)
                                Text(w.left(one)).font(mono(13)).fixedSize()
                            }
                        }
                    }
                }
            }
            Spacer(minLength: 0)
            if due > 0 {
                VStack(spacing: 4) {
                    ForEach(x.due.prefix(due), id: \.self) { d in
                        HStack(spacing: 8) {
                            Group {
                                if let c = d.c { Dot(color: c) } else { Image(systemName: "flag").font(.system(size: 12)).foregroundStyle(Color.dim) } // no subject
                            }
                            .frame(width: 18)
                            Text(d.n).font(mono(12, .medium)).lineLimit(2)
                            Spacer(minLength: 6)
                            Text(w.due(d.d)).font(mono(12, .regular)).foregroundStyle(Color.dim)
                        }
                    }
                }
                Spacer(minLength: 0)
            }
            HStack(spacing: 8) {
                // These open Orbit, since they need typing.
                if x.has("food") { Link(destination: link("food")) { Tile(icon: "fork.knife", color: .orange, text: "Food") } }
                if x.has("money") { Link(destination: link("purchase")) { Tile(icon: "creditcard", color: .green, text: "Buy") } }
                Link(destination: link("catch")) { Tile(icon: "tray.and.arrow.down", color: .pink, text: "Catch") }
            }
        }
    }
}

struct Tile: View {
    let icon: String
    let color: Color
    let text: String
    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon).font(.system(size: 15)).foregroundStyle(color)
            Text(text).font(mono(12, .medium)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, minHeight: 40)
        .background(Color.soft, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
    }
}

struct Tight: LabelStyle {
    func makeBody(configuration: Configuration) -> some View { HStack(spacing: 4) { configuration.icon; configuration.title } }
}

// MARK: Dynamic Island

struct StudyActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: StudyAttributes.self) { c in
            let s = c.state.study
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Doing(s: s)
                    Spacer(minLength: 8)
                    SoFar(s: s)
                }
                Main(s: s)
            }
            .padding(16)
            .activityBackgroundTint(Color(hex: "#211a1d"))
            .activitySystemActionForegroundColor(.white)
            .widgetURL(link("open/study"))
        } dynamicIsland: { c in
            let s = c.state.study
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Doing(s: s).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.trailing) { SoFar(s: s).padding(.trailing, 6) }
                // The names are down here, where they get more width than beside the camera.
                DynamicIslandExpandedRegion(.bottom) { Main(s: s).padding(.horizontal, 6) }
            } compactLeading: {
                Mark(s: s).padding(.leading, 4)
            } compactTrailing: {
                Clock(s: s).font(mono(12)).multilineTextAlignment(.trailing).lineLimit(1).minimumScaleFactor(0.7).frame(width: 50).padding(.leading, 8).foregroundStyle(s.on ? Color.white : Color(hex: "#f0d070"))
            } minimal: {
                Mark(s: s)
            }
            .widgetURL(link("open/study"))
        }
    }
}

/// What the timer is doing, at the top left.
struct Doing: View {
    let s: Snapshot.Study
    var body: some View {
        if s.on { Text("Studying").font(mono(13)).foregroundStyle(.white).lineLimit(1) } else {
            Label("On a break", systemImage: "cup.and.saucer").labelStyle(Tight()).font(mono(12)).foregroundStyle(Color(hex: "#f0d070")).lineLimit(1).minimumScaleFactor(0.75)
        }
    }
}

/// All of today's studying. It counts along while the timer runs, and stands still on a break.
struct SoFar: View {
    let s: Snapshot.Study
    var body: some View {
        if let today = s.today {
            let from = Date(ms: s.since - today), m = Int(today / 6e4)
            Group {
                if s.on { Text("\(Text(timerInterval: from...from.addingTimeInterval(24 * 36e2), countsDown: false)) today") } else { Text("\(m < 60 ? "\(m)m" : "\(m / 60)h \(m % 60)m") today") }
            }
            .font(mono(12)).monospacedDigit().multilineTextAlignment(.trailing).foregroundStyle(.white.opacity(0.7)).lineLimit(1).minimumScaleFactor(0.75)
            .frame(maxWidth: 104, alignment: .trailing)
        }
    }
}

/// The clock with the subject and the task below it, and the buttons.
struct Main: View {
    let s: Snapshot.Study
    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 1) {
                Clock(s: s).font(mono(32)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.8)
                HStack(spacing: 7) {
                    Dot(color: s.c, size: 12, onBlack: true)
                    Text(s.n).font(mono(13, .medium)).foregroundStyle(.white.opacity(0.9)).lineLimit(2).minimumScaleFactor(0.75)
                }
                if let what = s.what { Text(what).font(mono(12, .regular)).foregroundStyle(.white.opacity(0.7)).lineLimit(2).minimumScaleFactor(0.75) }
            }
            Spacer(minLength: 4)
            Rounds(s: s)
        }
    }
}

/// The subject's color, or a cup on a break.
struct Mark: View {
    let s: Snapshot.Study
    var body: some View {
        if s.on { Dot(color: s.c, size: 16, onBlack: true) } else { Image(systemName: "cup.and.saucer.fill").font(.system(size: 13)).foregroundStyle(Color(hex: "#f0d070")) }
    }
}

struct Rounds: View {
    let s: Snapshot.Study
    var body: some View {
        HStack(spacing: 10) {
            Button(intent: StudyButton(s.on ? "pause" : "resume")) { Image(systemName: s.on ? "pause.fill" : "play.fill").frame(width: 48, height: 48).background(Color.rose, in: Circle()).foregroundStyle(Color.onRose) }.accessibilityLabel(s.on ? "Pause" : "Resume")
            Button(intent: StudyButton("finish")) { Image(systemName: "checkmark").frame(width: 48, height: 48).background(Color(hex: "#333331"), in: Circle()).foregroundStyle(.white) }.accessibilityLabel("Finish")
        }
        .font(.system(size: 18, weight: .bold))
        .buttonStyle(.plain)
    }
}

/// Round, like the study timer's.
struct Check: View {
    var body: some View { Image(systemName: "checkmark").font(.system(size: 18, weight: .bold)).frame(width: 48, height: 48).background(Color(hex: "#333331"), in: Circle()).foregroundStyle(.white) }
}

struct TenActivity: Widget {
    private static let sky = Color(hex: "#9fcfee")

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TenAttributes.self) { c in
            VStack(alignment: .leading, spacing: 4) {
                Self.head(c.state.ten)
                Self.main(c.state.ten, over: c.isStale)
            }
            .padding(16)
            .activityBackgroundTint(Color(hex: "#211a1d"))
            .activitySystemActionForegroundColor(.white)
            .widgetURL(link("open/today"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Self.head(c.state.ten).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.bottom) { Self.main(c.state.ten, over: c.isStale).padding(.horizontal, 6) }
            } compactLeading: {
                Image(systemName: "hourglass").font(.system(size: 14, weight: .semibold)).foregroundStyle(Self.sky).padding(.leading, 4)
            } compactTrailing: {
                if c.isStale { Image(systemName: "checkmark").foregroundStyle(Self.sky) } else { Self.clock(c.state.ten).font(mono(13)).multilineTextAlignment(.trailing).frame(width: 44).foregroundStyle(Self.sky) }
            } minimal: {
                Image(systemName: "hourglass").font(.system(size: 13, weight: .semibold)).foregroundStyle(Self.sky)
            }
            .widgetURL(link("open/today"))
        }
    }

    private static func head(_ t: Snapshot.Ten) -> some View {
        Label("\(Int(t.length)) minutes", systemImage: "hourglass").labelStyle(Tight()).font(mono(13)).foregroundStyle(sky).lineLimit(1).minimumScaleFactor(0.75)
    }

    private static func clock(_ t: Snapshot.Ten) -> some View {
        Text(timerInterval: Date(ms: t.end - t.length * 6e4)...Date(ms: t.end), countsDown: true).monospacedDigit()
    }

    private static func main(_ t: Snapshot.Ten, over: Bool) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                if over { Text("That's \(Int(t.length)) minutes. Nice work.").font(mono(17)).foregroundStyle(.white).lineLimit(2).minimumScaleFactor(0.75) } else { clock(t).font(mono(32)).foregroundStyle(.white) }
                Text(t.text).font(mono(13, .regular)).foregroundStyle(.white.opacity(0.8)).lineLimit(2).minimumScaleFactor(0.75)
            }
            Spacer(minLength: 4)
            Button(intent: TenDone()) { Check() }.buttonStyle(.plain).accessibilityLabel("Task done")
        }
    }
}

struct NextActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NextAttributes.self) { c in
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Self.head
                    Spacer(minLength: 8)
                    Self.left(c.state.event, now: c.isStale)
                }
                Self.main(c.state)
            }
            .padding(16)
            .activityBackgroundTint(Color(hex: "#211a1d"))
            .activitySystemActionForegroundColor(.white)
            .widgetURL(link("open/calendar"))
        } dynamicIsland: { c in
            let e = c.state.event
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Self.head.padding(.leading, 6) }
                DynamicIslandExpandedRegion(.trailing) { Self.left(e, now: c.isStale).padding(.trailing, 6) }
                DynamicIslandExpandedRegion(.bottom) { Self.main(c.state).padding(.horizontal, 6) }
            } compactLeading: {
                Dot(color: e.c, size: 16, onBlack: true).padding(.leading, 4)
            } compactTrailing: {
                Text(short(e.loc ?? "")).font(mono(13)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.6).frame(maxWidth: 50).padding(.leading, 8)
            } minimal: {
                Dot(color: e.c, size: 16, onBlack: true)
            }
            .widgetURL(link("open/calendar"))
        }
    }

    private static var head: some View { Text("Next up").font(mono(13)).foregroundStyle(.white).lineLimit(1) }

    @ViewBuilder private static func left(_ e: Snapshot.Event, now: Bool) -> some View {
        Group {
            if now { Text("Now") } else { Text("in \(Text(timerInterval: Date(ms: e.s - 108e5)...Date(ms: e.s), countsDown: true))") }
        }
        .font(mono(12)).monospacedDigit().multilineTextAlignment(.trailing).foregroundStyle(.white.opacity(0.7)).lineLimit(1).minimumScaleFactor(0.75)
        .frame(maxWidth: 104, alignment: .trailing)
    }

    private static func main(_ s: NextAttributes.ContentState) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 7) {
                Image(systemName: "mappin").font(.system(size: 20, weight: .semibold))
                Text(room(s.event.loc ?? "")).font(mono(26)).lineLimit(2).minimumScaleFactor(0.5)
            }
            .foregroundStyle(.white)
            HStack(spacing: 7) {
                Dot(color: s.event.c, size: 12, onBlack: true)
                Text(s.event.n).font(mono(13, .medium)).foregroundStyle(.white.opacity(0.9)).lineLimit(2).minimumScaleFactor(0.75)
            }
            Text(s.when).font(mono(12, .regular)).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
