import { App, PluginSettingTab, Setting } from 'obsidian';
import BooksParserPlugin from './main';
import { InsertMode, PluginSettings, SearchMode, SourceName } from './types';
import { DEFAULT_TEMPLATE } from './template';

export const DEFAULT_SETTINGS: PluginSettings = {
	defaultSource: 'livelib',
	searchMode: 'title',
	template: DEFAULT_TEMPLATE,
	insertMode: 'cursor',
	maxResults: 10,
};

export class BookParserSettingTab extends PluginSettingTab {
	plugin: BooksParserPlugin;

	constructor(app: App, plugin: BooksParserPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Books Parser RU — Настройки' });

		new Setting(containerEl)
			.setName('Источник по умолчанию')
			.setDesc('Откуда искать информацию о книгах')
			.addDropdown((dd) =>
				dd
					.addOption('livelib', 'Livelib')
					.addOption('litres', 'Litres')
					.addOption('openLibrary', 'Open Library')
					.setValue(this.plugin.settings.defaultSource)
					.onChange(async (value) => {
						this.plugin.settings.defaultSource = value as SourceName;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Режим поиска по умолчанию')
			.setDesc('Искать по названию или по автору')
			.addDropdown((dd) =>
				dd
					.addOption('title', 'По названию')
					.addOption('author', 'По автору')
					.setValue(this.plugin.settings.searchMode)
					.onChange(async (value) => {
						this.plugin.settings.searchMode = value as SearchMode;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Режим вставки')
			.setDesc('Куда вставлять найденные данные')
			.addDropdown((dd) =>
				dd
					.addOption('cursor', 'В позицию курсора')
					.addOption('append', 'В конец заметки')
					.setValue(this.plugin.settings.insertMode)
					.onChange(async (value) => {
						this.plugin.settings.insertMode = value as InsertMode;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Максимум результатов')
			.setDesc('Сколько книг показывать в списке (1–20)')
			.addSlider((sl) =>
				sl
					.setLimits(1, 20, 1)
					.setValue(this.plugin.settings.maxResults)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.maxResults = value;
						await this.plugin.saveSettings();
					})
			);

		containerEl.createEl('h3', { text: 'Шаблон заметки' });

		containerEl.createEl('p', {
			cls: 'setting-item-description',
			text: 'Доступные переменные: {{title}}, {{author}}, {{year}}, {{publisher}}, {{isbn}}, {{pages}}, {{series}}, {{genres}}, {{rating}}, {{cover}}, {{description}}, {{sourceUrl}}, {{language}}, {{date}}',
		});

		new Setting(containerEl)
			.setName('Шаблон')
			.addTextArea((ta) => {
				ta.inputEl.rows = 20;
				ta.inputEl.style.width = '100%';
				ta.inputEl.style.fontFamily = 'monospace';
				ta.setValue(this.plugin.settings.template).onChange(async (value) => {
					this.plugin.settings.template = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl).addButton((btn) =>
			btn
				.setButtonText('Сбросить шаблон')
				.onClick(async () => {
					this.plugin.settings.template = DEFAULT_TEMPLATE;
					await this.plugin.saveSettings();
					this.display();
				})
		);
	}
}
