/** Storage key for the light or dark choice. Shared by the boot script and useTheme. */
export const THEME_KEY = "diagone-theme";

/** Runs in <head> before paint: the saved choice, else the system setting. */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;
