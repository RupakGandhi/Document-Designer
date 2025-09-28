/* OptimizED Template Transformer - Frontend Application */

class TemplateTransformer {
  constructor() {
    this.currentDocument = null;
    this.editor = null;
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.setupTabSwitching();
    this.setupDragAndDrop();
    this.initializeEditor();
  }

  setupEventListeners() {
    // File upload
    const fileInput = document.getElementById('file-input');
    const processBtn = document.getElementById('process-btn');
    
    if (fileInput) {
      fileInput.addEventListener('change', this.handleFileSelect.bind(this));
    }
    
    if (processBtn) {
      processBtn.addEventListener('click', this.processDocument.bind(this));
    }

    // Editor buttons
    const saveBtn = document.getElementById('save-btn');
    const downloadDocxBtn = document.getElementById('download-docx-btn');
    const downloadPdfBtn = document.getElementById('download-pdf-btn');
    const resetBtn = document.getElementById('reset-btn');

    if (saveBtn) saveBtn.addEventListener('click', this.saveDocument.bind(this));
    if (downloadDocxBtn) downloadDocxBtn.addEventListener('click', () => this.downloadDocument('docx'));
    if (downloadPdfBtn) downloadPdfBtn.addEventListener('click', () => this.downloadDocument('pdf'));
    if (resetBtn) resetBtn.addEventListener('click', this.resetDocument.bind(this));

    // Google Auth
    const googleAuthBtn = document.getElementById('google-auth');
    if (googleAuthBtn) {
      googleAuthBtn.addEventListener('click', this.authenticateGoogle.bind(this));
    }
  }

  setupTabSwitching() {
    const tabs = document.querySelectorAll('.upload-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        // Remove active class from all tabs
        tabs.forEach(t => t.classList.remove('active'));
        // Add active class to clicked tab
        tab.classList.add('active');
      });
    });
  }

  setupDragAndDrop() {
    const uploadArea = document.getElementById('upload-area');
    if (!uploadArea) return;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      uploadArea.addEventListener(eventName, this.preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      uploadArea.addEventListener(eventName, () => uploadArea.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      uploadArea.addEventListener(eventName, () => uploadArea.classList.remove('dragover'), false);
    });

    uploadArea.addEventListener('drop', this.handleDrop.bind(this), false);
  }

  preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
      this.handleFiles(files);
    }
  }

  handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    this.handleFiles(files);
  }

  handleFiles(files) {
    const file = files[0];
    if (!this.validateFile(file)) {
      this.showError('Invalid file type. Please upload .docx, .pdf, or .txt files.');
      return;
    }

    this.displayFileInfo(file);
    this.selectedFile = file;
  }

  validateFile(file) {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/pdf', // .pdf
      'text/plain' // .txt
    ];
    return allowedTypes.includes(file.type);
  }

  displayFileInfo(file) {
    const uploadText = document.querySelector('.upload-text');
    if (uploadText) {
      uploadText.innerHTML = `
        <p><i class="fas fa-file"></i> ${file.name}</p>
        <p class="file-types">${this.formatFileSize(file.size)} - Ready to process</p>
      `;
    }
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async processDocument() {
    const processBtn = document.getElementById('process-btn');
    const originalText = processBtn.innerHTML;
    
    try {
      processBtn.innerHTML = '<span class="loading">Processing</span>';
      processBtn.disabled = true;

      let documentData = null;

      // Determine which input method is active
      const activeTab = document.querySelector('.upload-tab.active');
      const tabType = activeTab?.getAttribute('data-tab');

      if (tabType === 'upload' && this.selectedFile) {
        documentData = await this.processFile(this.selectedFile);
      } else if (tabType === 'paste') {
        const textInput = document.getElementById('text-input');
        const text = textInput?.value?.trim();
        if (!text) {
          throw new Error('Please enter some text to process');
        }
        documentData = await this.processText(text);
      } else if (tabType === 'google') {
        const googleUrl = document.getElementById('google-doc-url')?.value?.trim();
        if (!googleUrl) {
          throw new Error('Please provide a Google Docs URL');
        }
        documentData = await this.processGoogleDoc(googleUrl);
      } else {
        throw new Error('Please select a document to process');
      }

      if (documentData && documentData.success) {
        this.currentDocument = documentData.document;
        this.showEditor();
        this.renderDocument(this.currentDocument);
      } else {
        throw new Error(documentData?.error || 'Failed to process document');
      }

    } catch (error) {
      this.showError(error.message);
    } finally {
      processBtn.innerHTML = originalText;
      processBtn.disabled = false;
    }
  }

  async processFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });

    return await response.json();
  }

  async processText(text) {
    const response = await fetch('/api/process-text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ text })
    });

    return await response.json();
  }

  async processGoogleDoc(url) {
    // Extract document ID from Google Docs URL
    const docIdMatch = url.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
    if (!docIdMatch) {
      throw new Error('Invalid Google Docs URL');
    }

    const response = await fetch('/api/google-doc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ documentId: docIdMatch[1] })
    });

    return await response.json();
  }

  showEditor() {
    const editorSection = document.getElementById('editor-section');
    if (editorSection) {
      editorSection.style.display = 'block';
      editorSection.scrollIntoView({ behavior: 'smooth' });
    }
  }

  initializeEditor() {
    // Simple content-editable implementation
    // In a real application, you would use a library like Quill or TinyMCE
    const editorElement = document.getElementById('document-editor');
    if (editorElement) {
      editorElement.contentEditable = true;
      editorElement.addEventListener('input', this.handleEditorChange.bind(this));
    }
  }

  handleEditorChange() {
    // Track changes for saving
    this.hasUnsavedChanges = true;
  }

  renderDocument(document) {
    const editor = document.getElementById('document-editor');
    const outline = document.getElementById('outline-content');
    
    if (!editor || !document) return;

    // Generate HTML content with OptimizED styling
    let html = this.generateStyledHTML(document);
    editor.innerHTML = html;

    // Generate outline
    if (outline) {
      const outlineHTML = this.generateOutline(document);
      outline.innerHTML = outlineHTML;
    }
  }

  generateStyledHTML(document) {
    let html = '<div class="document-preview">';
    
    // Add cover page elements
    html += `
      <div class="cover-page" style="text-align: center; page-break-after: always; margin-bottom: 2rem;">
        <img src="/assets/logo.png" alt="OptimizED Strategic Solutions" style="height: 120px; margin: 2rem 0;" />
        <h1 style="font-family: 'Playfair Display', serif; color: #4D7673; font-size: 3rem; margin: 1rem 0;">
          ${document.title || 'OptimizED Document'}
        </h1>
        <div style="background: url('/assets/tagline-bg.jpg') center/cover; padding: 3rem; margin: 2rem 0; border-radius: 12px;">
          <h2 style="font-family: 'Playfair Display', serif; color: #4D7673; font-size: 2rem; margin: 0; text-shadow: 0 2px 4px rgba(255,255,255,0.8);">
            Empowering Potential, Elevating Impact
          </h2>
        </div>
        <p style="color: #6C757D; font-size: 1.2rem; margin-top: 2rem;">
          OptimizED Strategic Solutions
        </p>
      </div>
    `;

    // Process document elements
    if (document.elements) {
      document.elements.forEach(element => {
        switch (element.type) {
          case 'heading':
            const level = Math.min(element.level || 1, 6);
            html += `<h${level}>${element.content}</h${level}>`;
            break;
          case 'paragraph':
            html += `<p>${element.content}</p>`;
            break;
          case 'list-item':
            html += `<li>${element.content}</li>`;
            break;
          default:
            html += `<p>${element.content}</p>`;
        }
      });
    }

    html += '</div>';
    return html;
  }

  generateOutline(document) {
    let outline = '<ul>';
    
    if (document.elements) {
      document.elements.forEach((element, index) => {
        if (element.type === 'heading') {
          const level = element.level || 1;
          const indent = (level - 1) * 20;
          outline += `
            <li style="margin-left: ${indent}px; margin: 0.5rem 0;">
              <a href="#heading-${index}" style="color: #4D7673; text-decoration: none; font-weight: ${level === 1 ? '600' : '400'};">
                ${element.content}
              </a>
            </li>
          `;
        }
      });
    }
    
    outline += '</ul>';
    return outline;
  }

  async saveDocument() {
    if (!this.currentDocument) return;

    const saveBtn = document.getElementById('save-btn');
    const originalText = saveBtn.innerHTML;

    try {
      saveBtn.innerHTML = '<span class="loading">Saving</span>';
      saveBtn.disabled = true;

      // Get updated content from editor
      const editor = document.getElementById('document-editor');
      const updatedContent = editor.innerHTML;

      // In a real implementation, send updated content to server
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      this.hasUnsavedChanges = false;
      this.showSuccess('Document saved successfully');

    } catch (error) {
      this.showError('Failed to save document');
    } finally {
      saveBtn.innerHTML = originalText;
      saveBtn.disabled = false;
    }
  }

  async downloadDocument(format) {
    if (!this.currentDocument) return;

    const button = document.getElementById(`download-${format}-btn`);
    const originalText = button.innerHTML;

    try {
      button.innerHTML = `<span class="loading">Generating ${format.toUpperCase()}</span>`;
      button.disabled = true;

      const response = await fetch(`/api/export/${format}/mock-doc-id`);
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `optimized-document.${format}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        this.showSuccess(`${format.toUpperCase()} downloaded successfully`);
      } else {
        throw new Error(`Failed to generate ${format.toUpperCase()}`);
      }

    } catch (error) {
      this.showError(error.message);
    } finally {
      button.innerHTML = originalText;
      button.disabled = false;
    }
  }

  resetDocument() {
    if (confirm('Are you sure you want to reset? All changes will be lost.')) {
      this.currentDocument = null;
      this.hasUnsavedChanges = false;
      
      // Hide editor section
      const editorSection = document.getElementById('editor-section');
      if (editorSection) {
        editorSection.style.display = 'none';
      }

      // Reset file input
      const fileInput = document.getElementById('file-input');
      if (fileInput) {
        fileInput.value = '';
      }

      // Reset text input
      const textInput = document.getElementById('text-input');
      if (textInput) {
        textInput.value = '';
      }

      // Reset upload area text
      const uploadText = document.querySelector('.upload-text');
      if (uploadText) {
        uploadText.innerHTML = `
          <p>Drag & drop your file here or click to browse</p>
          <p class="file-types">Supports: .docx, .pdf, .txt</p>
        `;
      }

      // Reset selected file
      this.selectedFile = null;
    }
  }

  async authenticateGoogle() {
    // Placeholder for Google OAuth implementation
    this.showInfo('Google Docs integration will be available in the next version');
  }

  showError(message) {
    this.showNotification(message, 'error');
  }

  showSuccess(message) {
    this.showNotification(message, 'success');
  }

  showInfo(message) {
    this.showNotification(message, 'info');
  }

  showNotification(message, type = 'info') {
    // Simple notification system
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 1rem 1.5rem;
      border-radius: 6px;
      color: white;
      font-weight: 600;
      z-index: 1000;
      max-width: 300px;
      animation: slideIn 0.3s ease;
    `;

    switch (type) {
      case 'error':
        notification.style.background = '#dc3545';
        break;
      case 'success':
        notification.style.background = '#28a745';
        break;
      case 'info':
      default:
        notification.style.background = '#17a2b8';
        break;
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    // Auto remove after 5 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
          notification.remove();
        }, 300);
      }
    }, 5000);
  }
}

// Add slide animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
`;
document.head.appendChild(style);

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new TemplateTransformer();
});

// Warn about unsaved changes
window.addEventListener('beforeunload', (e) => {
  if (window.templateTransformer && window.templateTransformer.hasUnsavedChanges) {
    e.preventDefault();
    e.returnValue = '';
  }
});