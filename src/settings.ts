import { App, PluginSettingTab, Setting } from 'obsidian';
import SyncScrollPlugin from './main';

export class SyncScrollSettingTab extends PluginSettingTab {
	plugin: SyncScrollPlugin;

	constructor(app: App, plugin: SyncScrollPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'SyncScroll Settings' });

		new Setting(containerEl)
			.setName('Sync Mode')
			.setDesc('Choose how scrolling is synchronized between panes. Based on:')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('percentage', 'Percentage')
					.addOption('pixel', 'Pixel')
					.setValue(this.plugin.settings.syncMode)
					.onChange(async (value: 'percentage' | 'pixel') => {
						this.plugin.settings.syncMode = value;
						await this.plugin.saveSettings();
					}),
			);
	}
}