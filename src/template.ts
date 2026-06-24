import { BookMetadata } from './types';

export const DEFAULT_TEMPLATE = `---
title: "{{title}}"
author: "{{author}}"
year: {{year}}
publisher: "{{publisher}}"
isbn: {{isbn}}
pages: {{pages}}
series: "{{series}}"
genres: [{{genres}}]
rating: {{rating}}
cover: "{{cover}}"
source: "{{sourceUrl}}"
date_added: {{date}}
---

# {{title}}

{{description}}
`;

export class TemplateEngine {
	render(template: string, data: BookMetadata): string {
		const today = new Date().toISOString().split('T')[0];

		const vars: Record<string, string> = {
			title: data.title ?? '',
			author: data.author ?? '',
			year: data.year ?? '',
			publisher: data.publisher ?? '',
			isbn: data.isbn ?? '',
			pages: data.pages ?? '',
			series: data.series ?? '',
			genres: data.genres?.join(', ') ?? '',
			rating: data.rating ?? '',
			cover: data.cover ?? '',
			sourceUrl: data.sourceUrl ?? '',
			description: data.description ?? '',
			language: data.language ?? '',
			date: today,
		};

		return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
			return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : '';
		});
	}
}
