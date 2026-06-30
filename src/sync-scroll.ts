import { Editor, Notice, Workspace } from 'obsidian';
import { SyncPair, ScrollState, SyncScrollSettings } from './types';
import { findSplitViewPair } from './utils/workspace';

export class SyncScrollManager {
	private isActive = false;
	private syncPair: SyncPair | null = null;
	private abortController: AbortController | null = null;
	private leftScroller: HTMLElement | null = null;
	private rightScroller: HTMLElement | null = null;
	private isSyncing = false;
	private percentageOffset: number = 0;
	private workspace: Workspace | null = null;
	private settings: SyncScrollSettings | null = null;

	start(workspace: Workspace, settings: SyncScrollSettings): void {
		if (this.isActive) {
			this.stop();
		}

		this.workspace = workspace;
		this.syncPair = findSplitViewPair(workspace);

		if (!this.syncPair) {
			new Notice('No split view detected. Please open two files side by side first.');
			return;
		}

		this.isActive = true;
		this.settings = settings;
		this.percentageOffset = 0;
		this.setupScrollSync();
		new Notice('Sync scrolling enabled');
	}

	stop(): void {
		if (!this.isActive) return;

		this.isActive = false;

		if (this.abortController) {
			this.abortController.abort();
			this.abortController = null;
		}

		this.leftScroller = null;
		this.rightScroller = null;
		this.syncPair = null;
		this.percentageOffset = 0;
		this.workspace = null;
		this.settings = null;
		new Notice('Sync scrolling disabled');
	}

	isRunning(): boolean {
		return this.isActive;
	}

	pauseSync(): void {
		this.isSyncing = true;
	}

	resumeSync(): void {
		if (this.leftScroller && this.rightScroller) {
			const leftState = this.getScrollState(this.leftScroller);
			const rightState = this.getScrollState(this.rightScroller);
			if (leftState && rightState) {
				this.percentageOffset = rightState.percentage - leftState.percentage;
			}
		}
		this.isSyncing = false;
	}

	private setupScrollSync(): void {
		if (!this.syncPair) return;

		const { leftView, rightView } = this.syncPair;

		this.abortController = new AbortController();
		const signal = this.abortController.signal;

		this.leftScroller = leftView.contentEl.querySelector('.cm-scroller') as HTMLElement;
		this.rightScroller = rightView.contentEl.querySelector('.cm-scroller') as HTMLElement;

		if (this.leftScroller) {
			this.leftScroller.addEventListener('scroll', () => {
				if (!this.isActive || this.isSyncing || !this.syncPair) return;
				this.syncFromLeft();
			}, { signal });
		}

		if (this.rightScroller) {
			this.rightScroller.addEventListener('scroll', () => {
				if (!this.isActive || this.isSyncing || !this.syncPair) return;
				this.syncFromRight();
			}, { signal });
		}
	}

	private syncFromLeft(): void {
		if (!this.syncPair || !this.leftScroller || !this.rightScroller || !this.settings) return;

		this.isSyncing = true;
	
		if (this.settings.syncMode === 'percentage') {
			const state = this.getScrollState(this.leftScroller);
			const targetState: ScrollState = {
				percentage: state.percentage + this.percentageOffset
			};
			this.applyScrollState(this.rightScroller, targetState);
		} else if (this.settings.syncMode === 'pixel') {
			const targetScrollTop = this.leftScroller.scrollTop;
			const maxScrollTop = this.rightScroller.scrollHeight - this.rightScroller.clientHeight;
			// Apply scroll, but don't scroll past the end of the shorter file
			this.rightScroller.scrollTop = Math.min(targetScrollTop, maxScrollTop);
		}

		requestAnimationFrame(() => {
			this.isSyncing = false;
		});
	}

	private syncFromRight(): void {
		if (!this.syncPair || !this.leftScroller || !this.rightScroller || !this.settings) return;

		this.isSyncing = true;

		if (this.settings.syncMode === 'percentage') {
			const state = this.getScrollState(this.rightScroller);
			const targetState: ScrollState = {
				percentage: state.percentage - this.percentageOffset
			};
			this.applyScrollState(this.leftScroller, targetState);
		} else if (this.settings.syncMode === 'pixel') {
			const targetScrollTop = this.rightScroller.scrollTop;
			const maxScrollTop = this.leftScroller.scrollHeight - this.leftScroller.clientHeight;
			// Apply scroll, but don't scroll past the end of the shorter file
			this.leftScroller.scrollTop = Math.min(targetScrollTop, maxScrollTop);
		}

		requestAnimationFrame(() => {
			this.isSyncing = false;
		});
	}

	private getScrollState(scroller: HTMLElement): ScrollState {
		const scrollTop = scroller.scrollTop;
		const scrollHeight = scroller.scrollHeight - scroller.clientHeight;
		// Avoid division by zero if scrollHeight is 0
		const percentage = scrollHeight > 0 ? scrollTop / scrollHeight : 0;

		return { percentage };
	}

	private applyScrollState(scroller: HTMLElement, state: ScrollState): void {
		const scrollHeight = scroller.scrollHeight - scroller.clientHeight;
		// Clamp percentage between 0 and 1 to prevent overscrolling
		const clampedPercentage = Math.max(0, Math.min(1, state.percentage));
		scroller.scrollTop = clampedPercentage * scrollHeight;
	}
}
