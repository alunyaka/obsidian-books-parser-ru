export function stripTags(html: string): string {
	return html.replace(/<[^>]+>/g, '').trim();
}

export function decodeEntities(html: string): string {
	return html
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#x27;/g, "'")
		.replace(/&#39;/g, "'")
		.replace(/&nbsp;/g, ' ')
		.replace(/&laquo;/g, '«')
		.replace(/&raquo;/g, '»')
		.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
			String.fromCodePoint(parseInt(hex, 16))
		)
		.replace(/&#(\d+);/g, (_, dec) =>
			String.fromCodePoint(parseInt(dec, 10))
		);
}

export function extractNextData(html: string): unknown | null {
	const match = html.match(
		/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
	);
	if (!match) return null;
	try {
		return JSON.parse(match[1]);
	} catch {
		return null;
	}
}

export function extractAttr(
	html: string,
	tagPattern: string,
	attr: string
): string | null {
	const re = new RegExp(`<${tagPattern}[^>]*\\s${attr}="([^"]*)"`, 'i');
	const match = html.match(re);
	return match ? decodeEntities(match[1]) : null;
}

export function extractInnerText(html: string, tagPattern: string): string | null {
	const re = new RegExp(`<${tagPattern}[^>]*>([\\s\\S]*?)<\\/`, 'i');
	const match = html.match(re);
	return match ? decodeEntities(stripTags(match[1])).trim() : null;
}
