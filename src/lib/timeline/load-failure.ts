/** 按需载入的东西（三维库、地图）没打开时，分清是没下载下来还是这台设备不支持：前一种刷新页面就好。
 *  常见的一种：网站更新后还开着旧页面，旧文件已经不在了。 */
export const isDownloadFailure = (error: unknown) => /dynamically imported module|importing a module script|failed to fetch|load failed|networkerror|preload/i.test(error instanceof Error ? error.message : String(error));
