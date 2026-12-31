/** 走进城里要下载的文件（public/walk/ 底下）的地址。构建时每个文件带上内容的指纹（?v=…，见 astro.config.mjs）：
 *  内容没变，浏览器直接用存着的，不用一个个去问；内容变了地址就变，不会新程序配上旧模型。开发和单测时没有这张表，用原来的地址。 */
declare const __WALK_FILES__: Record<string, string> | undefined;
const PRINTS: Record<string, string> = typeof __WALK_FILES__ === 'undefined' ? {} : __WALK_FILES__ ?? {};
const BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/walk/`;
export const walkFile = (path: string) => (PRINTS[path] ? `${BASE}${path}?v=${PRINTS[path]}` : BASE + path);
