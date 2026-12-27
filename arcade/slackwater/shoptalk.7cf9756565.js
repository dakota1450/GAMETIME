// One voice at a time.
import { clamp } from 'slackwater/math.js';
export function extendShopTalk(UI) {
  UI.prototype.shopTalk = function (c, k, pr, u, seen) {
    const a = k.aside, g = this.g; if (!a || g.shop.hag || k.st === 'pay' || k.st === 'ask' || k.st === 'cup' || k.st === 'leave' || k.st === 'by' || k.pat < 0.55 || this.sales.length) return false;
    const t = g.time - a.t; if (t > 1.95 || k.em && k.em.t0 > a.t) return false;
    const [x, y] = pr(k.x, k.k === 'tall' ? 2.5 : 1.48 * (k.L.size || 1), k.z); if (!seen(x, y)) return false;
    c.globalAlpha = clamp(Math.min(t, 1.95 - t) * 7); c.font = `${Math.round(17 * u)}px Fell`; const w = c.measureText(a.text).width + 19 * u, Y = this.clearY(x, y - 17 * u, w / 2, 19 * u);
    this.scrap(c, x, Y, w, 24 * u, 4, false, '#fff0cf'); c.fillStyle = '#291c30'; c.fillText(a.text, x, Y + u); c.beginPath(); c.moveTo(x - 4 * u, Y + 10 * u); c.lineTo(x + 4 * u, Y + 10 * u); c.lineTo(x, Y + 19 * u); c.fillStyle = '#fff0cf'; c.fill(); c.globalAlpha = 1; return true;
  };
}
