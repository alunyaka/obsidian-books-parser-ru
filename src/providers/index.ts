import { SourceName } from '../types';
import { BaseProvider } from './base';
import { LivelibProvider } from './livelib';
import { LitresProvider } from './litres';
import { OpenLibraryProvider } from './openLibrary';

export function getProvider(source: SourceName): BaseProvider {
	switch (source) {
		case 'livelib':
			return new LivelibProvider();
		case 'litres':
			return new LitresProvider();
		case 'openLibrary':
			return new OpenLibraryProvider();
	}
}

export const SOURCE_LABELS: Record<SourceName, string> = {
	livelib: 'Livelib',
	litres: 'Litres',
	openLibrary: 'Open Library',
};
