import CoreSpotlight
import UniformTypeIdentifiers

/// Makes every country findable in the iPhone's own search. Tapping a result opens its card.
enum Spotlight {
    static func indexCountries() {
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0"
        guard UserDefaults.standard.string(forKey: "spotlightBuild") != build else { return }
        DispatchQueue.global(qos: .utility).async {
            let items = Country.all(in: BundledSite.root.appendingPathComponent("data/core")).map { c -> CSSearchableItem in
                let about = CSSearchableItemAttributeSet(contentType: .content)
                about.title = [c.name, c.flag].filter { !$0.isEmpty }.joined(separator: " ")
                about.contentDescription = "Visa rules, safety, costs and best months"
                about.keywords = [c.name, c.capital, "travel", "visa"].filter { !$0.isEmpty }
                let item = CSSearchableItem(uniqueIdentifier: c.id, domainIdentifier: "countries", attributeSet: about)
                item.expirationDate = .distantFuture
                return item
            }
            guard !items.isEmpty else { return }
            CSSearchableIndex.default().indexSearchableItems(items) { error in
                if error == nil { UserDefaults.standard.set(build, forKey: "spotlightBuild") }
            }
        }
    }
}
