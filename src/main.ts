import { Plugin } from 'obsidian';
import { SearchModal } from './modal';
import { BookParserSettingTab, DEFAULT_SETTINGS } from './settings';
import { PluginSettings } from './types';

export default class BooksParserPlugin extends Plugin {
	settings!: PluginSettings;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.addCommand({
			id: 'search-book-ru',
			name: 'Найти информацию о книге',
			callback: () => new SearchModal(this.app, this).open(),
		});

		this.addSettingTab(new BookParserSettingTab(this.app, this));
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			await this.loadData()
		);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
