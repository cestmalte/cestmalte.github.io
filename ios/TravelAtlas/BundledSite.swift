import Foundation
import WebKit

/// Answers atlas://app/explore/… from the files inside the app, so everything works without internet.
final class BundledSite: NSObject, WKURLSchemeHandler {
    static let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)
    private static let types = [
        "html": "text/html", "css": "text/css", "js": "text/javascript", "json": "application/json", "svg": "image/svg+xml",
        "png": "image/png", "webp": "image/webp", "jpg": "image/jpeg", "webmanifest": "application/manifest+json", "txt": "text/plain",
        "woff2": "font/woff2",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        var path = String(url.path.dropFirst("/explore".count)).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if path.isEmpty { path = "index.html" }
        let file = Self.root.appendingPathComponent(path).standardizedFileURL
        guard url.path.hasPrefix("/explore"), file.path.hasPrefix(Self.root.standardizedFileURL.path + "/"),
              let data = FreshData.newer(than: path) ?? (try? Data(contentsOf: file, options: .mappedIfSafe)) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            task.didFinish()
            return
        }
        let type = Self.types[file.pathExtension] ?? "application/octet-stream"
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": type.hasPrefix("text") || type.hasSuffix("json") ? type + "; charset=utf-8" : type,
            "Content-Length": String(data.count),
            "Cache-Control": "no-store",
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}   // every answer above is complete at once
}

/// Travel warnings, visa rules and exchange rates change more often than the app. Once a day the app asks the website for
/// these files (data only, never code) and uses them from the next start. Without internet, the packed ones are used.
enum FreshData {
    private static let files = ["data/fx.json", "data/risk.json", "data/advice-de.json", "data/core/visa-all.json"]
    private static let checked = "freshDataChecked"

    // one folder per app build: after an app update the packed files are newer than old downloads
    private static let folder: URL = {
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0"
        return support.appendingPathComponent("fresh-\(build)", isDirectory: true)
    }()

    static func newer(than path: String) -> Data? {
        files.contains(path) ? try? Data(contentsOf: folder.appendingPathComponent(path)) : nil
    }

    static func refresh() {
        guard let version = try? String(contentsOf: BundledSite.root.appendingPathComponent("version.txt"), encoding: .utf8)
            .trimmingCharacters(in: .whitespacesAndNewlines) else { return }
        let last = UserDefaults.standard.double(forKey: checked)
        guard Date().timeIntervalSince1970 - last > 86_400 else { return }
        let session = URLSession(configuration: .ephemeral)
        Task {
            var all = true
            for file in files {
                guard let url = URL(string: "https://cestmalte.eu/\(version)/\(file)"),
                      let (data, answer) = try? await session.data(from: url), (answer as? HTTPURLResponse)?.statusCode == 200,
                      (try? JSONSerialization.jsonObject(with: data)) != nil else { all = false; continue }
                let target = folder.appendingPathComponent(file)
                try? FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? data.write(to: target, options: .atomic)
            }
            if all { UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: checked) }
        }
    }
}

let support: URL = {
    let url = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
    return url
}()

/// iOS may clear a web view's storage. The passports, visited countries and settings are therefore also kept in a file of the
/// app, which is part of the user's own iPhone backup. bridge.js puts them back if the web storage is empty.
enum UserDataCopy {
    private static let file = support.appendingPathComponent("user-data.json")
    static func save(_ data: [String: String]) {
        if let json = try? JSONSerialization.data(withJSONObject: data) { try? json.write(to: file, options: .atomic) }
    }
    static func json() -> String {
        guard let data = try? Data(contentsOf: file), let json = String(data: data, encoding: .utf8) else { return "null" }
        // line separators are allowed in JSON but used to break scripts
        return json.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }
}
