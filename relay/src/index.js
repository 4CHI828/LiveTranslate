// 即時翻譯-奇奇828 的旅伴同步對話：把加密過的文字轉給同一個房間的其他手機。
// 看不懂內容（鑰匙只在 QR code 的 # 後面，瀏覽器不會送過來），也不儲存任何訊息。
import { DurableObject } from 'cloudflare:workers';
import page from './join.html';

const MAX_PEOPLE = 10, MAX_SIZE = 24000, HOURS = 4;

export default {
	async fetch(req, env) {
		const url = new URL(req.url), room = /^\/r\/([A-Za-z0-9_-]{22})$/.exec(url.pathname);
		if (room) {
			if (req.headers.get('Upgrade') !== 'websocket') return new Response('要用 WebSocket 連線', { status: 426 });
			return env.ROOM.get(env.ROOM.idFromName(room[1])).fetch(req);
		}
		if (url.pathname !== '/') return new Response('Not found', { status: 404 });
		return new Response(page, {
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				'Cache-Control': 'no-cache',
				'Referrer-Policy': 'no-referrer',
				'X-Content-Type-Options': 'nosniff',
				'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' wss: ws:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
			},
		});
	},
};

export class Room extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // 不用叫醒房間就能回應
	}

	async fetch() {
		const { 0: client, 1: server } = new WebSocketPair();
		// 手機每 25 秒會 ping 一次。兩分鐘沒消息的多半已經斷線，不要佔名額
		const open = this.ctx.getWebSockets().filter((w) => {
			if (w.readyState !== 1) return false;
			if (Date.now() - Math.max(w.deserializeAttachment().at, this.ctx.getWebSocketAutoResponseTimestamp(w) || 0) < 120000) return true;
			w.close(4002, 'gone');
			return false;
		});
		if (open.length >= MAX_PEOPLE) {
			server.accept();
			server.close(4001, 'full');
			return new Response(null, { status: 101, webSocket: client });
		}
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({ at: Date.now(), n: 0 });
		if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + HOURS * 3600e3);
		this.count();
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(ws, msg) {
		if (typeof msg !== 'string' || msg.length > MAX_SIZE) return ws.close(1009, 'too big');
		// 每個人 10 秒最多 40 則，免得被拿來灌訊息
		let { at, n } = ws.deserializeAttachment();
		if (Date.now() - at > 10000) { at = Date.now(); n = 0; }
		if (++n > 40) return ws.close(4008, 'too fast');
		ws.serializeAttachment({ at, n });
		for (const o of this.ctx.getWebSockets()) if (o !== ws) try { o.send(msg); } catch (e) { /* 剛斷線的 */ }
	}

	webSocketClose(ws, code) {
		try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (e) { /* 已經關了 */ }
		this.count(ws);
	}

	webSocketError(ws) {
		this.count(ws);
	}

	/** 房間最多開 4 小時。 */
	async alarm() {
		for (const ws of this.ctx.getWebSockets()) try { ws.close(4000, 'time'); } catch (e) { /* 已經關了 */ }
		await this.ctx.storage.deleteAll();
	}

	/** 告訴大家現在有幾支手機。這是唯一沒加密的訊息。 */
	count(gone) {
		const all = this.ctx.getWebSockets().filter((w) => w !== gone && w.readyState === 1);
		for (const w of all) try { w.send('{"n":' + all.length + '}'); } catch (e) { /* 剛斷線的 */ }
	}
}
