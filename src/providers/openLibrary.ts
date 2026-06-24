import { BookMetadata, SearchQuery, SearchResult, SourceName } from '../types';
import { BaseProvider } from './base';

interface OLSearchDoc {
	key: string;
	title: string;
	author_name?: string[];
	first_publish_year?: number;
	publisher?: string[];
	isbn?: string[];
	number_of_pages_median?: number;
	subject?: string[];
	cover_i?: number;
}

interface OLSearchResponse {
	docs: OLSearchDoc[];
}

interface OLWorkDescription {
	type?: string;
	value?: string;
}

interface OLWork {
	description?: string | OLWorkDescription;
}

export class OpenLibraryProvider extends BaseProvider {
	readonly name: SourceName = 'openLibrary';

	private readonly FIELDS =
		'key,title,author_name,first_publish_year,publisher,isbn,number_of_pages_median,subject,cover_i';

	async search(query: SearchQuery): Promise<SearchResult[]> {
		const param = query.mode === 'author' ? 'author' : 'title';
		const url = `https://openlibrary.org/search.json?${param}=${this.encodeQuery(query.text)}&fields=${this.FIELDS}&limit=10`;

		const data = await this.getJson<OLSearchResponse>(url);
		if (!data.docs) return [];

		return data.docs.map((doc) => ({
			title: doc.title,
			author: doc.author_name?.join(', ') ?? '',
			coverUrl: doc.cover_i
				? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
				: undefined,
			year: doc.first_publish_year?.toString(),
			sourceUrl: `https://openlibrary.org${doc.key}`,
			source: this.name,
		}));
	}

	async fetchDetails(result: SearchResult): Promise<BookMetadata> {
		const key = result.sourceUrl.replace('https://openlibrary.org', '');

		let description: string | undefined;
		try {
			const work = await this.getJson<OLWork>(`https://openlibrary.org${key}.json`);
			if (work.description) {
				description =
					typeof work.description === 'string'
						? work.description
						: work.description.value;
			}
		} catch {
			// description is optional
		}

		// Re-fetch search doc for full fields
		const url = `https://openlibrary.org/search.json?q=${this.encodeQuery(result.title)}&fields=${this.FIELDS}&limit=5`;
		const data = await this.getJson<OLSearchResponse>(url);
		const doc = data.docs?.find(
			(d) => `https://openlibrary.org${d.key}` === result.sourceUrl
		) ?? data.docs?.[0];

		if (!doc) {
			return {
				title: result.title,
				author: result.author,
				description,
				cover: result.coverUrl,
				year: result.year,
				sourceUrl: result.sourceUrl,
				source: this.name,
			};
		}

		return {
			title: doc.title,
			author: doc.author_name?.join(', ') ?? result.author,
			year: doc.first_publish_year?.toString(),
			publisher: doc.publisher?.[0],
			isbn: doc.isbn?.[0],
			description,
			cover: doc.cover_i
				? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
				: result.coverUrl,
			pages: doc.number_of_pages_median?.toString(),
			genres: doc.subject?.slice(0, 5),
			sourceUrl: result.sourceUrl,
			source: this.name,
		};
	}
}
