// vibration where the phone allows it (Android Chrome; iPhones ignore it silently)
export const buzz = (p) => { try { navigator.vibrate?.(p) } catch (e) {} }
