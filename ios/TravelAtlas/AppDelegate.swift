import UIKit
import CoreSpotlight

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Spotlight.indexCountries()
        FreshData.refresh()
        return true
    }
}

/// Everything that can open the app at a certain place ends in one short command, which js/bridge.js understands:
/// "c=JPN" opens a country, "do=quiz" (surprise, travels, compare) opens a tool.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let atlas = AtlasViewController()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = atlas
        window.makeKeyAndVisible()
        self.window = window
        if let item = options.shortcutItem { atlas.open(item.type) }
        if let url = options.urlContexts.first?.url { open(url) }
        options.userActivities.forEach(open)
    }

    func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        atlas.open(item.type)
        completionHandler(true)
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        if let url = contexts.first?.url { open(url) }
    }

    func scene(_ scene: UIScene, continue activity: NSUserActivity) { open(activity) }

    /// travelatlas://open?c=JPN (the widget uses these)
    private func open(_ url: URL) {
        if let command = url.query { atlas.open(command) }
    }

    private func open(_ activity: NSUserActivity) {
        guard activity.activityType == CSSearchableItemActionType,
              let id = activity.userInfo?[CSSearchableItemActivityIdentifier] as? String else { return }
        atlas.open("c=" + id)
    }
}
