import SwiftUI
import WidgetKit

/// "Country of the day" on the Home Screen. A tap opens the country in the app.
@main
struct CountryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "CountryOfTheDay", provider: Days()) { CountryView(country: $0.country) }
            .configurationDisplayName("Country of the day")
            .description("A new country every day.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct Day: TimelineEntry {
    let date: Date
    let country: Country?
}

struct Days: TimelineProvider {
    /// Countries without a German travel warning, in an order that looks random but is the same on every device.
    private static let list: [Country] = Country.all(in: Bundle.main.resourceURL!)
        .filter { !$0.warned && !$0.flag.isEmpty && $0.budget != nil }
        .sorted { mix($0.id) < mix($1.id) }

    private static func mix(_ s: String) -> UInt32 { s.utf8.reduce(2_166_136_261) { ($0 ^ UInt32($1)) &* 16_777_619 } }

    private func day(_ date: Date) -> Day {
        let n = Calendar.current.dateComponents([.day], from: Date(timeIntervalSince1970: 0), to: date).day ?? 0
        return Day(date: date, country: Self.list.isEmpty ? nil : Self.list[n % Self.list.count])
    }

    func placeholder(in context: Context) -> Day { day(Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Day) -> Void) { completion(day(Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Day>) -> Void) {
        let today = Calendar.current.startOfDay(for: Date())
        completion(Timeline(entries: (0..<7).map { day(Calendar.current.date(byAdding: .day, value: $0, to: today)!) }, policy: .atEnd))
    }
}

struct CountryView: View {
    let country: Country?
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    private var paper: Color { scheme == .dark ? Color(red: 0.129, green: 0.118, blue: 0.106) : Color(red: 0.969, green: 0.957, blue: 0.929) }
    private var red: Color { Color(red: 0.878, green: 0.271, blue: 0.227) }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .widgetURL(country.flatMap { URL(string: "travelatlas://open?c=\($0.id)") })
            .paper(paper)
    }

    @ViewBuilder private var content: some View {
        if let c = country {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(c.flag).font(.system(size: 34))
                    Spacer(minLength: 0)
                    Text("Country of the day").font(.caption2).foregroundColor(red)
                    Text(c.name).font(.system(.title3, design: .serif)).lineLimit(2).minimumScaleFactor(0.7)
                    if family == .systemSmall { Text(c.capital).font(.caption).foregroundColor(.secondary).lineLimit(1) }
                }
                if family != .systemSmall {
                    Spacer()
                    VStack(alignment: .leading, spacing: 8) {
                        fact("Capital", c.capital)
                        fact("Main language", c.language)
                        if let b = c.budget { fact("A day costs about", "€\(b)") }
                    }
                    .frame(maxWidth: 150, alignment: .leading)
                }
            }
        } else {
            Text("Travel Atlas")
        }
    }

    @ViewBuilder private func fact(_ label: String, _ value: String) -> some View {
        if !value.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                Text(label).font(.caption2).foregroundColor(.secondary)
                Text(value).font(.footnote).lineLimit(1)
            }
        }
    }
}

private extension View {
    @ViewBuilder func paper(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17, *) { containerBackground(color, for: .widget) } else { padding().background(color) }
    }
}
