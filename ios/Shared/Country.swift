import Foundation

/// The few facts the iPhone search and the widget need, read from the same files as the map.
struct Country {
    let id, name, flag, capital, language: String
    let budget: Int?      // euros a day
    let warned: Bool      // the German Foreign Office warns about at least part of the country

    static func all(in folder: URL) -> [Country] {
        func read(_ file: String) -> Any? {
            (try? Data(contentsOf: folder.appendingPathComponent(file))).flatMap { try? JSONSerialization.jsonObject(with: $0) }
        }
        guard let list = read("entities.json") as? [[String: Any]],
              let facts = (read("countries.json") as? [String: Any])?["countries"] as? [String: [String: Any]] else { return [] }
        return list.compactMap { entry in
            guard let id = entry["id"] as? String, let name = entry["name"] as? String else { return nil }
            let c = facts[id] ?? [:]
            return Country(id: id, name: name, flag: c["flag"] as? String ?? "", capital: c["capital"] as? String ?? "",
                           language: c["main_lang"] as? String ?? "", budget: (c["budget_eur"] as? NSNumber)?.intValue,
                           warned: (c["risk"] as? String) != "none")
        }
    }
}
