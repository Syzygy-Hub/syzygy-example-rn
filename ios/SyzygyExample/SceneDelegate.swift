import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }

    let appDelegate = UIApplication.shared.delegate as! AppDelegate
    guard let factory = appDelegate.reactNativeFactory else { return }

    let newWindow = UIWindow(windowScene: windowScene)
    newWindow.backgroundColor = UIColor(named: "LaunchBackground")
    window = newWindow
    appDelegate.window = newWindow

    factory.startReactNative(
      withModuleName: "SyzygyExample",
      in: newWindow,
      launchOptions: nil
    )
  }
}
