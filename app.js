// Speak to Alexa - Main Application

class SpeakToAlexa {
    constructor() {
        this.commands = [];
        this.editingId = null;
        this.voices = [];
        this.selectedVoice = null;

        this.init();
    }

    init() {
        this.loadCommands();
        this.loadVoices();
        this.bindEvents();
        this.render();
    }

    // Load available voices
    loadVoices() {
        const loadVoicesList = () => {
            this.voices = speechSynthesis.getVoices();
            this.populateVoiceSelect();
        };

        // Chrome loads voices async
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = loadVoicesList;
        }
        loadVoicesList();
    }

    populateVoiceSelect() {
        const select = document.getElementById('voice-select');
        select.innerHTML = '';

        // Filter for English voices and sort by name
        const englishVoices = this.voices
            .filter(v => v.lang.startsWith('en'))
            .sort((a, b) => a.name.localeCompare(b.name));

        // Add all voices if no English ones found
        const voicesToUse = englishVoices.length > 0 ? englishVoices : this.voices;

        voicesToUse.forEach((voice, index) => {
            const option = document.createElement('option');
            option.value = voice.name;
            option.textContent = `${voice.name} (${voice.lang})`;
            if (voice.default) {
                option.selected = true;
                this.selectedVoice = voice;
            }
            select.appendChild(option);
        });

        // Default to first voice if none marked as default
        if (!this.selectedVoice && voicesToUse.length > 0) {
            this.selectedVoice = voicesToUse[0];
            select.value = this.selectedVoice.name;
        }
    }

    // Load commands from localStorage
    loadCommands() {
        const saved = localStorage.getItem('alexaCommands');
        if (saved) {
            this.commands = JSON.parse(saved);
        } else {
            // Add some example commands
            this.commands = [
                {
                    id: this.generateId(),
                    name: 'Everything On',
                    text: 'Alexa, turn on all lights',
                    color: '#00a8e1',
                    rate: 1,
                    volume: 1,
                    voice: null
                },
                {
                    id: this.generateId(),
                    name: 'Goodnight',
                    text: 'Alexa, goodnight',
                    color: '#9f7aea',
                    rate: 1,
                    volume: 1,
                    voice: null
                }
            ];
            this.saveCommands();
        }
    }

    // Save commands to localStorage
    saveCommands() {
        localStorage.setItem('alexaCommands', JSON.stringify(this.commands));
    }

    // Generate unique ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Bind event listeners
    bindEvents() {
        // Add button
        document.getElementById('add-button').addEventListener('click', () => this.openModal());

        // Close modal
        document.getElementById('close-modal').addEventListener('click', () => this.closeModal());
        document.getElementById('modal').addEventListener('click', (e) => {
            if (e.target.id === 'modal') this.closeModal();
        });

        // Form submission
        document.getElementById('command-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCommand();
        });

        // Test speech button
        document.getElementById('test-speech').addEventListener('click', () => this.testSpeech());

        // Color presets
        document.querySelectorAll('.color-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('button-color').value = btn.dataset.color;
                document.querySelectorAll('.color-preset').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
            });
        });

        // Voice select
        document.getElementById('voice-select').addEventListener('change', (e) => {
            this.selectedVoice = this.voices.find(v => v.name === e.target.value);
        });

        // Speech rate display
        document.getElementById('speech-rate').addEventListener('input', (e) => {
            document.getElementById('rate-value').textContent = `${e.target.value}x`;
        });

        // Volume display
        document.getElementById('speech-volume').addEventListener('input', (e) => {
            document.getElementById('volume-value').textContent = `${Math.round(e.target.value * 100)}%`;
        });

        // Export/Import
        document.getElementById('export-commands').addEventListener('click', () => this.exportCommands());
        document.getElementById('import-commands').addEventListener('click', () => {
            document.getElementById('import-file').click();
        });
        document.getElementById('import-file').addEventListener('change', (e) => this.importCommands(e));

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.closeModal();
        });
    }

    // Render command buttons
    render() {
        const grid = document.getElementById('buttons-grid');
        grid.innerHTML = '';

        if (this.commands.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <div class="icon">🔊</div>
                    <p>No commands yet. Tap "Add New Command" to get started!</p>
                </div>
            `;
            return;
        }

        this.commands.forEach(cmd => {
            const button = document.createElement('div');
            button.className = 'command-button';
            button.style.setProperty('--button-color', cmd.color);
            button.dataset.id = cmd.id;

            button.innerHTML = `
                <div class="button-actions">
                    <button class="btn-icon edit" title="Edit">✏️</button>
                    <button class="btn-icon delete" title="Delete">🗑️</button>
                </div>
                <div class="button-name">${this.escapeHtml(cmd.name)}</div>
                <div class="button-preview">${this.escapeHtml(cmd.text)}</div>
            `;

            // Main button click - speak command
            button.addEventListener('click', (e) => {
                if (!e.target.closest('.btn-icon')) {
                    this.speakCommand(cmd);
                }
            });

            // Edit button
            button.querySelector('.edit').addEventListener('click', (e) => {
                e.stopPropagation();
                this.openModal(cmd);
            });

            // Delete button
            button.querySelector('.delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteCommand(cmd.id);
            });

            grid.appendChild(button);
        });
    }

    // Speak a command using text-to-speech
    speakCommand(cmd) {
        // Cancel any ongoing speech
        speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(cmd.text);

        // Set voice
        if (cmd.voice) {
            const voice = this.voices.find(v => v.name === cmd.voice);
            if (voice) utterance.voice = voice;
        } else if (this.selectedVoice) {
            utterance.voice = this.selectedVoice;
        }

        utterance.rate = cmd.rate || 1;
        utterance.volume = cmd.volume || 1;

        // Visual feedback
        const buttonEl = document.querySelector(`[data-id="${cmd.id}"]`);
        if (buttonEl) {
            buttonEl.classList.add('speaking');

            // Add speaking indicator
            const indicator = document.createElement('div');
            indicator.className = 'speaking-indicator';
            indicator.innerHTML = '<span></span><span></span><span></span>';
            buttonEl.appendChild(indicator);
        }

        utterance.onend = () => {
            if (buttonEl) {
                buttonEl.classList.remove('speaking');
                const indicator = buttonEl.querySelector('.speaking-indicator');
                if (indicator) indicator.remove();
            }
        };

        utterance.onerror = () => {
            if (buttonEl) {
                buttonEl.classList.remove('speaking');
                const indicator = buttonEl.querySelector('.speaking-indicator');
                if (indicator) indicator.remove();
            }
            this.showToast('Speech failed. Please try again.', 'error');
        };

        speechSynthesis.speak(utterance);
        this.showToast(`Speaking: "${cmd.name}"`, 'success');
    }

    // Test speech from modal
    testSpeech() {
        const text = document.getElementById('command-text').value;
        if (!text.trim()) {
            this.showToast('Please enter some text first', 'error');
            return;
        }

        speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);

        const voiceName = document.getElementById('voice-select').value;
        const voice = this.voices.find(v => v.name === voiceName);
        if (voice) utterance.voice = voice;

        utterance.rate = parseFloat(document.getElementById('speech-rate').value);
        utterance.volume = parseFloat(document.getElementById('speech-volume').value);

        speechSynthesis.speak(utterance);
    }

    // Open modal for add/edit
    openModal(cmd = null) {
        const modal = document.getElementById('modal');
        const title = document.getElementById('modal-title');
        const form = document.getElementById('command-form');

        if (cmd) {
            this.editingId = cmd.id;
            title.textContent = 'Edit Command';
            document.getElementById('button-name').value = cmd.name;
            document.getElementById('command-text').value = cmd.text;
            document.getElementById('button-color').value = cmd.color;
            document.getElementById('speech-rate').value = cmd.rate || 1;
            document.getElementById('rate-value').textContent = `${cmd.rate || 1}x`;
            document.getElementById('speech-volume').value = cmd.volume || 1;
            document.getElementById('volume-value').textContent = `${Math.round((cmd.volume || 1) * 100)}%`;

            if (cmd.voice) {
                document.getElementById('voice-select').value = cmd.voice;
            }
        } else {
            this.editingId = null;
            title.textContent = 'Add New Command';
            form.reset();
            document.getElementById('button-color').value = '#00a8e1';
            document.getElementById('rate-value').textContent = '1.0x';
            document.getElementById('volume-value').textContent = '100%';
        }

        // Update color preset selection
        document.querySelectorAll('.color-preset').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.color === document.getElementById('button-color').value);
        });

        modal.classList.remove('hidden');
        document.getElementById('button-name').focus();
    }

    // Close modal
    closeModal() {
        document.getElementById('modal').classList.add('hidden');
        this.editingId = null;
    }

    // Save command (add or edit)
    saveCommand() {
        const name = document.getElementById('button-name').value.trim();
        const text = document.getElementById('command-text').value.trim();
        const color = document.getElementById('button-color').value;
        const rate = parseFloat(document.getElementById('speech-rate').value);
        const volume = parseFloat(document.getElementById('speech-volume').value);
        const voice = document.getElementById('voice-select').value;

        if (!name || !text) {
            this.showToast('Please fill in all fields', 'error');
            return;
        }

        if (this.editingId) {
            // Edit existing
            const index = this.commands.findIndex(c => c.id === this.editingId);
            if (index !== -1) {
                this.commands[index] = {
                    ...this.commands[index],
                    name,
                    text,
                    color,
                    rate,
                    volume,
                    voice
                };
            }
            this.showToast('Command updated!', 'success');
        } else {
            // Add new
            this.commands.push({
                id: this.generateId(),
                name,
                text,
                color,
                rate,
                volume,
                voice
            });
            this.showToast('Command added!', 'success');
        }

        this.saveCommands();
        this.render();
        this.closeModal();
    }

    // Delete command
    deleteCommand(id) {
        if (confirm('Are you sure you want to delete this command?')) {
            this.commands = this.commands.filter(c => c.id !== id);
            this.saveCommands();
            this.render();
            this.showToast('Command deleted', 'success');
        }
    }

    // Export commands as JSON
    exportCommands() {
        const data = JSON.stringify(this.commands, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'alexa-commands.json';
        a.click();

        URL.revokeObjectURL(url);
        this.showToast('Commands exported!', 'success');
    }

    // Import commands from JSON
    importCommands(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const imported = JSON.parse(e.target.result);
                if (Array.isArray(imported)) {
                    // Add unique IDs to imported commands
                    imported.forEach(cmd => {
                        cmd.id = this.generateId();
                    });
                    this.commands = [...this.commands, ...imported];
                    this.saveCommands();
                    this.render();
                    this.showToast(`Imported ${imported.length} commands!`, 'success');
                } else {
                    throw new Error('Invalid format');
                }
            } catch (err) {
                this.showToast('Failed to import commands', 'error');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    }

    // Show toast notification
    showToast(message, type = 'success') {
        // Remove existing toast
        const existing = document.querySelector('.toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.remove(), 3000);
    }

    // Escape HTML to prevent XSS
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    window.app = new SpeakToAlexa();
});

// Register service worker for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {
            // Service worker registration failed, but app still works
        });
    });
}
