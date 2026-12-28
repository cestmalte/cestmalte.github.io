import CoreLocation

/// "Show where I am": asks for the location only when the button is tapped, never in the background.
final class LocationBridge: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var waiting: [([String: Any]) -> Void] = []

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }

    /// the words of the web's Permissions API
    var status: String {
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: return "granted"
        case .notDetermined: return "prompt"
        default: return "denied"
        }
    }

    func request(_ done: @escaping ([String: Any]) -> Void) {
        waiting.append(done)
        switch status {
        case "granted": manager.requestLocation()
        case "prompt": manager.requestWhenInUseAuthorization()
        default: finish(["code": 1])
        }
    }

    private func finish(_ result: [String: Any]) {
        let all = waiting
        waiting = []
        all.forEach { $0(result) }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard !waiting.isEmpty else { return }
        if status == "granted" { manager.requestLocation() } else if status == "denied" { finish(["code": 1]) }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let c = locations.last else { return }
        finish(["latitude": c.coordinate.latitude, "longitude": c.coordinate.longitude, "accuracy": c.horizontalAccuracy])
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        finish(["code": (error as? CLError)?.code == .denied ? 1 : 2])
    }
}
