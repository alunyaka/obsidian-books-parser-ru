export type SourceName = 'livelib' | 'litres' | 'openLibrary';
export type SearchMode = 'title' | 'author';
export type InsertMode = 'cursor' | 'append';

export interface BookMetadata {
	title: string;
	author: string;
	year?: string;
	publisher?: string;
	isbn?: string;
	description?: string;
	cover?: string;
	rating?: string;
	genres?: string[];
	pages?: string;
	series?: string;
	language?: string;
	source: SourceName;
	sourceUrl?: string;
}

export interface SearchResult {
	title: string;
	author: string;
	coverUrl?: string;
	year?: string;
	sourceUrl: string;
	source: SourceName;
}

export interface SearchQuery {
	text: string;
	mode: SearchMode;
	source: SourceName;
}

export interface PluginSettings {
	defaultSource: SourceName;
	searchMode: SearchMode;
	template: string;
	insertMode: InsertMode;
	maxResults: number;
}
