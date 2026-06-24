import { requestUrl } from 'obsidian';
import { BookMetadata, SearchQuery, SearchResult, SourceName } from '../types';

export abstract class BaseProvider {
	abstract readonly name: SourceName;
	abstract search(query: SearchQuery): Promise<SearchResult[]>;
	abstract fetchDetails(result: SearchResult): Promise<BookMetadata>;

	protected encodeQuery(text: string): string {
		return encodeURIComponent(text.trim());
	}

	protected async get(url: string, headers?: Record<string, string>): Promise<string> {
		const response = await requestUrl({
			url,
			method: 'GET',
			headers: {
				'User-Agent':
					'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
				...headers,
			},
		});
		return response.text;
	}

	protected async getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
		const response = await requestUrl({
			url,
			method: 'GET',
			headers: {
				'User-Agent':
					'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
				Accept: 'application/json',
				...headers,
			},
		});
		return response.json as T;
	}
}
