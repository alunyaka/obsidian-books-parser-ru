import { BookMetadata, SearchQuery, SearchResult, SourceName } from '../types';
import { BaseProvider } from './base';
import { decodeEntities, stripTags } from '../utils/html';

export class LivelibProvider extends BaseProvider {
	readonly name: SourceName = 'livelib';

	private readonly BASE = 'https://www.livelib.ru';

	async search(query: SearchQuery): Promise<SearchResult[]> {
		const encoded = this.encodeQuery(query.text);
		const url =
			query.mode === 'author'
				? `${this.BASE}/find/books/${encoded}`
				: `${this.BASE}/find/books/${encoded}`;

		let html: string;
		try {
			html = await this.get(url);
		} catch {
			return [];
		}

		return this.parseSearchResults(html);
	}

	private parseSearchResults(html: string): SearchResult[] {
		const results: SearchResult[] = [];

		// Each book result is inside an <object> tag with class "book" on livelib
		// Pattern matches book card blocks
		const blockRe =
			/<object[^>]*class="[^"]*book[^"]*"[^>]*>([\s\S]*?)<\/object>/g;
		let match: RegExpExecArray | null;

		while ((match = blockRe.exec(html)) !== null) {
			const block = match[1];
			const parsed = this.parseBookBlock(block);
			if (parsed) results.push(parsed);
			if (results.length >= 10) break;
		}

		// Fallback: try div-based structure
		if (results.length === 0) {
			const divRe = /<div[^>]*class="[^"]*book-item[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g;
			while ((match = divRe.exec(html)) !== null) {
				const block = match[1];
				const parsed = this.parseBookBlock(block);
				if (parsed) results.push(parsed);
				if (results.length >= 10) break;
			}
		}

		return results;
	}

	private parseBookBlock(block: string): SearchResult | null {
		// Title and link
		const titleMatch = block.match(
			/<a[^>]*href="(\/book\/[^"]+)"[^>]*>([^<]+)<\/a>/
		);
		if (!titleMatch) return null;

		const href = titleMatch[1];
		const title = decodeEntities(titleMatch[2].trim());

		// Author
		const authorMatch = block.match(
			/<a[^>]*href="\/author\/[^"]*"[^>]*>([^<]+)<\/a>/
		);
		const author = authorMatch ? decodeEntities(authorMatch[1].trim()) : '';

		// Cover image
		const imgMatch = block.match(/<img[^>]*src="([^"]+)"[^>]*>/);
		const coverUrl = imgMatch ? imgMatch[1] : undefined;

		// Year — look for 4-digit year in parentheses or plain
		const yearMatch = block.match(/\b(19|20)\d{2}\b/);
		const year = yearMatch ? yearMatch[0] : undefined;

		return {
			title,
			author,
			coverUrl,
			year,
			sourceUrl: `${this.BASE}${href}`,
			source: this.name,
		};
	}

	async fetchDetails(result: SearchResult): Promise<BookMetadata> {
		let html: string;
		try {
			html = await this.get(result.sourceUrl);
		} catch {
			return {
				title: result.title,
				author: result.author,
				cover: result.coverUrl,
				year: result.year,
				sourceUrl: result.sourceUrl,
				source: this.name,
			};
		}

		return this.parseDetailPage(html, result);
	}

	private parseDetailPage(html: string, fallback: SearchResult): BookMetadata {
		// Title — h1
		const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
		const title = titleMatch
			? decodeEntities(stripTags(titleMatch[1])).trim()
			: fallback.title;

		// Author
		const authorMatch = html.match(
			/<a[^>]*href="\/author\/[^"]*"[^>]*itemprop="author"[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/
		) ?? html.match(/<a[^>]*href="\/author\/[^"]*"[^>]*>([\s\S]*?)<\/a>/);
		const author = authorMatch
			? decodeEntities(stripTags(authorMatch[1])).trim()
			: fallback.author;

		// Cover — og:image or first big img
		const ogImgMatch = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/);
		const cover = ogImgMatch ? ogImgMatch[1] : fallback.coverUrl;

		// Rating
		const ratingMatch = html.match(
			/<span[^>]*class="[^"]*rating[^"]*"[^>]*>([\d.,]+)<\/span>/
		) ?? html.match(/itemprop="ratingValue"[^>]*>([\d.,]+)</);
		const rating = ratingMatch ? ratingMatch[1].replace(',', '.') : undefined;

		// Description
		const descMatch = html.match(
			/<div[^>]*id="lenta-card__book-description[^"]*"[^>]*>([\s\S]*?)<\/div>/
		) ?? html.match(/<div[^>]*class="[^"]*description[^"]*"[^>]*>([\s\S]*?)<\/div>/);
		const description = descMatch
			? decodeEntities(stripTags(descMatch[1])).trim()
			: undefined;

		// Year
		const yearMatch = html.match(
			/(?:год издания|издан)[^\d]*(\d{4})/i
		) ?? html.match(/itemprop="datePublished"[^>]*content="(\d{4})/);
		const year = yearMatch ? yearMatch[1] : fallback.year;

		// Publisher
		const publisherMatch = html.match(
			/<a[^>]*href="\/publisher\/[^"]*"[^>]*>([\s\S]*?)<\/a>/
		);
		const publisher = publisherMatch
			? decodeEntities(stripTags(publisherMatch[1])).trim()
			: undefined;

		// Pages
		const pagesMatch = html.match(/(\d+)\s*(?:стр|страниц|с\.)/i);
		const pages = pagesMatch ? pagesMatch[1] : undefined;

		// Genres
		const genresRe = /<a[^>]*href="\/genre\/[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
		const genres: string[] = [];
		let gm: RegExpExecArray | null;
		while ((gm = genresRe.exec(html)) !== null) {
			const g = decodeEntities(stripTags(gm[1])).trim();
			if (g && !genres.includes(g)) genres.push(g);
			if (genres.length >= 5) break;
		}

		// Series
		const seriesMatch = html.match(
			/<a[^>]*href="\/series\/[^"]*"[^>]*>([\s\S]*?)<\/a>/
		);
		const series = seriesMatch
			? decodeEntities(stripTags(seriesMatch[1])).trim()
			: undefined;

		// ISBN
		const isbnMatch = html.match(/ISBN[:\s]*([\d\-X]{10,17})/i);
		const isbn = isbnMatch ? isbnMatch[1].replace(/[-\s]/g, '') : undefined;

		return {
			title,
			author,
			year,
			publisher,
			isbn,
			description,
			cover,
			rating,
			genres: genres.length ? genres : undefined,
			pages,
			series,
			sourceUrl: fallback.sourceUrl,
			source: this.name,
		};
	}
}
