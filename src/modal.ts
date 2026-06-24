import { App, MarkdownView, Modal, Notice, Setting } from 'obsidian';
import BooksParserPlugin from './main';
import { getProvider, SOURCE_LABELS } from './providers/index';
import { TemplateEngine } from './template';
import { BookMetadata, SearchMode, SearchResult, SourceName } from './types';

export class SearchModal extends Modal {
	private plugin: BooksParserPlugin;
	private engine: TemplateEngine;

	private query = '';
	private searchMode: SearchMode;
	private source: SourceName;

	constructor(app: App, plugin: BooksParserPlugin) {
		super(app);
		this.plugin = plugin;
		this.engine = new TemplateEngine();
		this.searchMode = plugin.settings.searchMode;
		this.source = plugin.settings.defaultSource;
	}

	onOpen(): void {
		this.titleEl.setText('Поиск книги');
		this.showSearchForm();
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private showSearchForm(): void {
		const { contentEl } = this;
		contentEl.empty();

		// Search input
		new Setting(contentEl)
			.setName('Название или автор')
			.addText((txt) => {
				txt.setPlaceholder('Например: Мастер и Маргарита').onChange((v) => {
					this.query = v;
				});
				// focus and trigger search on Enter
				txt.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
					if (e.key === 'Enter') this.runSearch();
				});
				window.setTimeout(() => txt.inputEl.focus(), 50);
			});

		// Search mode toggle
		new Setting(contentEl)
			.setName('Режим поиска')
			.addDropdown((dd) =>
				dd
					.addOption('title', 'По названию')
					.addOption('author', 'По автору')
					.setValue(this.searchMode)
					.onChange((v) => {
						this.searchMode = v as SearchMode;
					})
			);

		// Source selector
		new Setting(contentEl)
			.setName('Источник')
			.addDropdown((dd) => {
				for (const [key, label] of Object.entries(SOURCE_LABELS)) {
					dd.addOption(key, label);
				}
				dd.setValue(this.source).onChange((v) => {
					this.source = v as SourceName;
				});
			});

		// Search button
		new Setting(contentEl).addButton((btn) =>
			btn
				.setButtonText('Найти')
				.setCta()
				.onClick(() => this.runSearch())
		);
	}

	private async runSearch(): Promise<void> {
		const q = this.query.trim();
		if (!q) {
			new Notice('Введите название или автора книги');
			return;
		}

		const { contentEl } = this;
		contentEl.empty();
		const loadingEl = contentEl.createEl('p', {
			text: `Поиск в ${SOURCE_LABELS[this.source]}…`,
			cls: 'books-parser-loading',
		});

		try {
			const provider = getProvider(this.source);
			const results = await provider.search({
				text: q,
				mode: this.searchMode,
				source: this.source,
			});

			loadingEl.remove();

			if (results.length === 0) {
				this.showNoResults();
				return;
			}

			this.showResults(
				results.slice(0, this.plugin.settings.maxResults),
				provider
			);
		} catch (err) {
			loadingEl.remove();
			const msg =
				err instanceof Error ? err.message : 'Неизвестная ошибка';
			contentEl.createEl('p', {
				text: `Ошибка поиска: ${msg}`,
				cls: 'books-parser-error',
			});
			this.addBackButton();
		}
	}

	private showNoResults(): void {
		const { contentEl } = this;
		contentEl.createEl('p', {
			text: 'Книги не найдены. Попробуйте другой запрос или источник.',
		});
		this.addBackButton();
	}

	private showResults(
		results: SearchResult[],
		provider: ReturnType<typeof getProvider>
	): void {
		const { contentEl } = this;

		contentEl.createEl('p', {
			text: `Найдено ${results.length} книг. Нажмите на книгу для вставки.`,
			cls: 'books-parser-count',
		});

		const listEl = contentEl.createEl('div', { cls: 'books-parser-results' });

		for (const result of results) {
			const itemEl = listEl.createEl('div', { cls: 'books-parser-item' });

			// Cover thumbnail
			const coverEl = itemEl.createEl('div', { cls: 'books-parser-cover' });
			if (result.coverUrl) {
				const img = coverEl.createEl('img');
				img.src = result.coverUrl;
				img.width = 40;
				img.height = 60;
				img.alt = result.title;
				img.style.objectFit = 'cover';
				img.style.borderRadius = '2px';
			} else {
				coverEl.setText('📚');
				coverEl.style.fontSize = '2em';
				coverEl.style.lineHeight = '60px';
				coverEl.style.width = '40px';
				coverEl.style.textAlign = 'center';
			}

			// Book info
			const infoEl = itemEl.createEl('div', { cls: 'books-parser-info' });
			infoEl.createEl('strong', { text: result.title });
			infoEl.createEl('br');
			infoEl.createEl('span', {
				text: [result.author, result.year].filter(Boolean).join(' · '),
				cls: 'books-parser-meta',
			});

			// Click handler
			itemEl.style.cursor = 'pointer';
			itemEl.addEventListener('click', () =>
				this.onResultSelected(result, provider)
			);
		}

		this.addBackButton();
	}

	private async onResultSelected(
		result: SearchResult,
		provider: ReturnType<typeof getProvider>
	): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('p', { text: 'Загрузка деталей…' });

		let metadata: BookMetadata;
		try {
			metadata = await provider.fetchDetails(result);
		} catch {
			metadata = {
				title: result.title,
				author: result.author,
				cover: result.coverUrl,
				year: result.year,
				sourceUrl: result.sourceUrl,
				source: result.source,
			};
		}

		this.insertIntoNote(metadata);
		this.close();
	}

	private insertIntoNote(metadata: BookMetadata): void {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view) {
			new Notice('Откройте заметку Markdown перед вставкой данных о книге');
			return;
		}

		const text = this.engine.render(this.plugin.settings.template, metadata);
		const editor = view.editor;

		if (this.plugin.settings.insertMode === 'append') {
			const current = editor.getValue();
			editor.setValue(current + (current.endsWith('\n') ? '' : '\n') + text);
		} else {
			editor.replaceSelection(text);
		}

		new Notice(`Добавлено: ${metadata.title}`);
	}

	private addBackButton(): void {
		new Setting(this.contentEl).addButton((btn) =>
			btn.setButtonText('← Новый поиск').onClick(() => this.showSearchForm())
		);
	}
}
