import UIKit
import WebKit
import SafariServices

/// The map itself: the web code that is packed into the app, in a full-screen web view.
final class AtlasViewController: UIViewController {
    static let start = URL(string: "atlas://app/explore/")!
    static let site = "https://cestmalte.eu"

    private var web: WKWebView!
    private let location = LocationBridge()
    private let haptic = UIImpactFeedbackGenerator(style: .light)
    private var dark: Bool? { didSet { applyTheme() } }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        dark == nil ? .default : dark! ? .lightContent : .darkContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundledSite(), forURLScheme: "atlas")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "atlas")
        config.userContentController.addUserScript(WKUserScript(source: Self.bridge(), injectionTime: .atDocumentStart, forMainFrameOnly: true))

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never   // the page keeps clear of the notch itself (safe-area-inset)
        web.scrollView.bounces = false
        web.allowsLinkPreview = false
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        applyTheme()
        web.load(URLRequest(url: Self.start))
        #if DEBUG
        DebugLaunch.run(in: web)
        #endif
    }

    func open(_ command: String) {
        loadViewIfNeeded()
        // the page may still be loading: then the command waits in the page's own queue (bridge.js)
        pending = command
        flush()
    }
    private var pending: String?
    private var loaded = false
    private func flush() {
        guard loaded, let command = pending else { return }
        pending = nil
        web.callAsyncJavaScript("window.atlasApp.open(command)", arguments: ["command": command], in: nil, in: .page)
    }

    private func applyTheme() {
        view.backgroundColor = dark == nil ? UIColor(named: "Paper")
            : UIColor(named: "Paper")?.resolvedColor(with: UITraitCollection(userInterfaceStyle: dark! ? .dark : .light))
        setNeedsStatusBarAppearanceUpdate()
    }

    /// bridge.js plus the saved copy of the user's data, see UserDataCopy
    private static func bridge() -> String {
        let url = Bundle.main.url(forResource: "bridge", withExtension: "js")!
        let source = try! String(contentsOf: url, encoding: .utf8)
        return "window.__atlasSaved = \(UserDataCopy.json());\n" + source
    }

    // MARK: sharing

    private func share(_ items: [Any], reply: @escaping (Any?, String?) -> Void) {
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view   // iPad
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        sheet.completionWithItemsHandler = { _, done, _, _ in reply(done, nil) }
        top.present(sheet, animated: true)
    }

    private var top: UIViewController {
        var vc: UIViewController = self
        while let next = vc.presentedViewController { vc = next }
        return vc
    }

    private func openOutside(_ url: URL) {
        guard ["http", "https"].contains(url.scheme) else { UIApplication.shared.open(url); return }
        // an installed app (Google Maps, WhatsApp, Instagram) gets its own links, the rest opens in a Safari sheet
        UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { opened in
            if !opened { self.top.present(SFSafariViewController(url: url), animated: true) }
        }
    }
}

// MARK: - messages from bridge.js

extension AtlasViewController: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], let kind = body["do"] as? String else { return reply(nil, "bad message") }
        switch kind {
        case "save":
            if let data = body["data"] as? [String: String] { UserDataCopy.save(data) }
            reply(true, nil)
        case "theme":
            dark = body["dark"] as? Bool
            reply(true, nil)
        case "tap":
            haptic.impactOccurred()
            reply(true, nil)
        case "copy":
            UIPasteboard.general.string = body["text"] as? String
            reply(true, nil)
        case "share":
            var items: [Any] = []
            if let text = body["text"] as? String, !text.isEmpty { items.append(text) }
            if let link = body["url"] as? String, let url = URL(string: link) { items.append(url) }
            if let file = body["file"] as? String, let data = Data(base64Encoded: file) {
                let name = ((body["name"] as? String) ?? "travel-atlas") as NSString
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name.lastPathComponent)
                do { try data.write(to: url); items.append(url) } catch { return reply(nil, "Couldn't save the file") }
            }
            items.isEmpty ? reply(false, nil) : share(items, reply: reply)
        case "locationStatus":
            reply(location.status, nil)
        case "location":
            location.request { result in reply(result, nil) }
        default:
            reply(nil, "unknown message")
        }
    }
}

// MARK: - links and dialogs

extension AtlasViewController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == "atlas" {
            if url.path.hasPrefix("/explore") { return decisionHandler(.allow) }
            // the pages next to the map (legal notice, privacy, home page) stay on the website
            decisionHandler(.cancel)
            if let page = URL(string: Self.site + url.path + (url.path.hasSuffix("/") ? "" : "/")) { openOutside(page) }
            return
        }
        if url.scheme == "about" || url.scheme == "blob" { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated || action.targetFrame == nil { openOutside(url) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loaded = true; flush() }

    // iOS stops the page when memory is short; start it again instead of showing an empty screen
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { loaded = false; webView.load(URLRequest(url: webView.url ?? Self.start)) }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        top.present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        top.present(alert, animated: true)
    }
}
