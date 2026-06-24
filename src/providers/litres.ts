import { BookMetadata, SearchQuery, SearchResult, SourceName } from '../types';
import { BaseProvider } from './base';
import { decodeEntities, extractNextData, stripTags } from '../utils/html';

interface LitresBook {
	id?: number;
	title?: string;
	titleOriginal?: string;
	cover?: string;
	rating?: { rating?: number };
	authors?: Array<{ name?: string }>;
	sequences?: Array<{ name?: string }>;
	genres?: Array<{ name?: string }>;
	pages?: number;
	pubDate?: string;
	isbn?: string;
	annotation?: string;
	url?: string;
	textUrl?: string;
}

interface LitresSearchPageProps {
	searchResult?: {
		books?: LitresBook[];
	};
	data?: {
		items?: LitresBook[];
	};
}

interface LitresNextData {
	props?: {
		pageProps?: LitresSearchPageProps & {
			initialProps?: LitresSearchPageProps;
		};
	};
}

export class LitresProvider extends BaseProvider {
	readonly name: SourceName = 'litres';

	private readonly BASE = 'https://www.litres.ru';

	async search(query: SearchQuery): Promise<SearchResult[]> {
		const encoded = this.encodeQuery(query.text);
		const url =
			query.mode === 'author'
				? `${this.BASE}/search/?q=${encoded}&type=authors`
				: `${this.BASE}/search/?q=${encoded}&type=books`;

		let html: string;
		try {
			html = await this.get(url, { Accept: 'text/html' });
		} catch {
			return [];
		}

		const nextData = extractNextData(html) as LitresNextData | null;
		if (!nextData) return [];

		const books = this.extractBooks(nextData);
		return books.map((book) => this.bookToResult(book));
	}

	private extractBooks(nextData: LitresNextData): LitresBook[] {
		const pp = nextData?.props?.pageProps;
		if (!pp) return [];

		return (
			pp.searchResult?.books ??
			pp.initialProps?.searchResult?.books ??
			pp.data?.items ??
			pp.initialProps?.data?.items ??
			[]
		);
	}

	private bookToResult(book: LitresBook): SearchResult {
		const id = book.id;
		const slug = book.url ?? book.textUrl ?? '';
		const sourceUrl = slug
			? `${this.BASE}${slug.startsWith('/') ? '' : '/'}${slug}`
			: id
			? `${this.BASE}/book/${id}/`
			: this.BASE;

		return {
			title: book.title ?? '',
			author: book.authors?.map((a) => a.name ?? '').join(', ') ?? '',
			coverUrl: book.cover,
			year: book.pubDate ? book.pubDate.slice(0, 4) : undefined,
			sourceUrl,
			source: this.name,
		};
	}

	async fetchDetails(result: SearchResult): Promise<BookMetadata> {
		let html: string;
		try {
			html = await this.get(result.sourceUrl, { Accept: 'text/html' });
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

		const nextData = extractNextData(html) as LitresNextData | null;

		// Try to find the book in __NEXT_DATA__ of the detail page
		interface LitresDetailPageProps {
			book?: LitresBook;
			data?: { book?: LitresBook };
		}
		interface LitresDetailNextData {
			props?: { pageProps?: LitresDetailPageProps };
		}

		const detailData = nextData as unknown as LitresDetailNextData;
		const book: LitresBook | undefined =
			detailData?.props?.pageProps?.book ??
			detailData?.props?.pageProps?.data?.book;

		if (!book) {
			// Fallback: minimal scrape for description
			const descMatch = html.match(
				/<div[^>]*class="[^"]*biblio_book_descr[^"]*"[^>]*>([\s\S]*?)<\/div>/
			);
			const description = descMatch
				? decodeEntities(stripTags(descMatch[1])).trim()
				: undefined;

			return {
				title: result.title,
				author: result.author,
				cover: result.coverUrl,
				year: result.year,
				description,
				sourceUrl: result.sourceUrl,
				source: this.name,
			};
		}

		return {
			title: book.title ?? result.title,
			author: book.authors?.map((a) => a.name ?? '').join(', ') ?? result.author,
			year: book.pubDate ? book.pubDate.slice(0, 4) : result.year,
			publisher: undefined,
			isbn: book.isbn,
			description: book.annotation
				? decodeEntities(stripTags(book.annotation)).trim()
				: undefined,
			cover: book.cover ?? result.coverUrl,
			rating: book.rating?.rating?.toFixed(2),
			genres: book.genres?.map((g) => g.name ?? '').filter(Boolean),
			pages: book.pages?.toString(),
			series: book.sequences?.[0]?.name,
			sourceUrl: result.sourceUrl,
			source: this.name,
		};
	}
}
