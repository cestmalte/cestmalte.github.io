#if DEBUG
import WebKit

/// Only in test builds: `-js "<script>"` runs a script once the map is ready and prints what it returns, `-landscape` turns the screen.
/// The GitHub workflow uses it to check the app and to take the pictures.
enum DebugLaunch {
    static func run(in web: WKWebView) {
        let args = ProcessInfo.processInfo.arguments
        if args.contains("-landscape") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                web.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight))
            }
        }
        guard let i = args.firstIndex(of: "-js"), args.count > i + 1 else { return }
        attempt(args[i + 1], web, 60)
    }

    private static func attempt(_ script: String, _ web: WKWebView, _ left: Int) {
        web.evaluateJavaScript("document.documentElement.classList.contains('atlas-ready')") { ready, _ in
            guard ready as? Bool == true || left == 0 else {
                return DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { attempt(script, web, left - 1) }
            }
            web.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case .success(let value): print("RESULT \(value ?? "nothing")")
                case .failure(let error): print("RESULT error \((error as NSError).userInfo)")
                }
                fflush(stdout)
            }
        }
    }
}
#endif
