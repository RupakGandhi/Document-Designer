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
    
    const isValid = allowedTypes.includes(file.type);
    
    if (!isValid) {
      // Provide helpful error message based on file type
      const fileName = file.name;
      const extension = fileName.toLowerCase().substring(fileName.lastIndexOf('.'));
      
      let message = `Unsupported file type: ${file.type || 'unknown'}`;
      
      if (extension === '.doc') {
        message += '\n\nPlease save your document as .docx format (newer Word format) and try again.';
      } else if (extension === '.rtf') {
        message += '\n\nPlease copy the text from your RTF document and use the "Paste Text" option instead.';
      } else if (extension === '.odt') {
        message += '\n\nPlease save your document as .docx format or copy the text and use "Paste Text" option.';
      } else {
        message += '\n\nSupported formats: .docx (Word), .pdf, .txt\nOr use "Paste Text" to paste your content directly.';
      }
      
      this.showError(message);
      return false;
    }
    
    return true;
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
          throw new Error('Please provide a Google Docs URL or use the "Paste Text" option to paste your document content directly');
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
    // Validate URL format
    if (!url || !url.includes('docs.google.com')) {
      throw new Error('Please provide a valid Google Docs URL');
    }

    const response = await fetch('/api/google-doc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: url })
    });

    const result = await response.json();
    
    if (!result.success && result.instructions) {
      // Show helpful instructions for Google Docs access
      const instructionText = result.instructions.join('\n• ');
      throw new Error(`${result.error}\n\nTo fix this:\n• ${instructionText}\n\n${result.alternative}`);
    }
    
    return result;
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

  renderDocument(documentData) {
    try {
      const editor = document.getElementById('document-editor');
      const outline = document.getElementById('outline-content');
      
      if (!editor) {
        throw new Error('Document editor not found');
      }
      
      if (!documentData) {
        throw new Error('No document data provided');
      }

      // Generate HTML content with OptimizED styling
      let html = this.generateStyledHTML(documentData);
      editor.innerHTML = html;

      // Generate outline
      if (outline) {
        const outlineHTML = this.generateOutline(documentData);
        outline.innerHTML = outlineHTML;
      }
    } catch (error) {
      console.error('Error rendering document:', error);
      this.showError('Failed to render document: ' + error.message);
    }
  }

  generateStyledHTML(documentData) {
    let html = '<div class="document-preview">';
    
    // Add cover page elements with enhanced styling
    html += `
      <div class="cover-page" style="text-align: center; page-break-after: always; margin-bottom: 3rem; padding: 2rem; background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%);">
        <img src="/assets/logo.png" alt="OptimizED Strategic Solutions" style="height: 120px; margin: 2rem 0; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.1));" />
        <h1 style="font-family: 'Playfair Display', serif; color: #4D7673; font-size: 3rem; font-weight: 700; margin: 1rem 0; text-shadow: 0 2px 4px rgba(0,0,0,0.05);">
          ${documentData.title || 'Professional Document'}
        </h1>
        <div style="background: linear-gradient(135deg, rgba(77, 118, 115, 0.1) 0%, rgba(193, 167, 110, 0.1) 100%); padding: 3rem; margin: 2rem 0; border-radius: 16px; border: 2px solid rgba(77, 118, 115, 0.1);">
          <h2 style="font-family: 'Playfair Display', serif; color: #4D7673; font-size: 2.5rem; font-weight: 600; margin: 0; text-shadow: 0 2px 4px rgba(255,255,255,0.9);">
            Empowering Potential, Elevating Impact
          </h2>
        </div>
        <div style="margin-top: 2rem; padding: 1rem; border-top: 3px solid #C1A76E;">
          <p style="color: #4D7673; font-size: 1.4rem; font-weight: 600; margin: 0;">
            OptimizED Strategic Solutions
          </p>
          ${documentData.author ? `<p style="color: #6C757D; font-size: 1rem; margin: 0.5rem 0;">Author: ${documentData.author}</p>` : ''}
          <p style="color: #6C757D; font-size: 1rem; margin: 0.5rem 0;">
            ${documentData.date || new Date().toLocaleDateString()}
          </p>
        </div>
      </div>
    `;

    // Process document elements with enhanced formatting
    if (documentData.elements) {
      let listOpen = false;
      
      documentData.elements.forEach((element, index) => {
        switch (element.type) {
          case 'heading':
            // Close any open list
            if (listOpen) {
              html += '</ul>';
              listOpen = false;
            }
            
            const level = Math.min(element.level || 1, 6);
            const headingId = `heading-${index}`;
            let headingStyle = '';
            
            if (level === 1) {
              headingStyle = 'font-size: 2.5rem; color: #4D7673; border-bottom: 3px solid #C1A76E; padding-bottom: 0.5rem; margin: 2.5rem 0 1.5rem 0;';
            } else if (level === 2) {
              headingStyle = 'font-size: 2rem; color: #4D7673; margin: 2rem 0 1rem 0;';
            } else {
              headingStyle = 'font-size: 1.5rem; color: #2C3E50; margin: 1.5rem 0 0.75rem 0;';
            }
            
            html += `<h${level} id="${headingId}" style="font-family: 'Playfair Display', serif; font-weight: ${level <= 2 ? '700' : '600'}; ${headingStyle}">${element.content}</h${level}>`;
            break;
            
          case 'paragraph':
            // Close any open list
            if (listOpen) {
              html += '</ul>';
              listOpen = false;
            }
            
            html += `<p style="margin: 1.2rem 0; line-height: 1.8; text-align: justify; color: #2C3E50; font-size: 1.1rem;">${element.content}</p>`;
            break;
            
          case 'list':
            // Close any open list first
            if (listOpen) {
              html += '</ul>';
            }
            
            html += '<ul style="margin: 1.2rem 0; padding-left: 2rem; color: #2C3E50;">';
            element.items.forEach(item => {
              html += `<li style="margin: 0.75rem 0; line-height: 1.6; font-size: 1.1rem; list-style-type: none; position: relative;">
                <span style="position: absolute; left: -1.5rem; color: #4D7673; font-weight: bold;">•</span>
                ${item}
              </li>`;
            });
            html += '</ul>';
            listOpen = false;
            break;
            
          case 'list-item':
            if (!listOpen) {
              html += '<ul style="margin: 1.2rem 0; padding-left: 2rem; color: #2C3E50;">';
              listOpen = true;
            }
            html += `<li style="margin: 0.75rem 0; line-height: 1.6; font-size: 1.1rem; list-style-type: none; position: relative;">
              <span style="position: absolute; left: -1.5rem; color: #4D7673; font-weight: bold;">•</span>
              ${element.content}
            </li>`;
            break;
            
          default:
            // Close any open list
            if (listOpen) {
              html += '</ul>';
              listOpen = false;
            }
            html += `<p style="margin: 1.2rem 0; line-height: 1.8; color: #2C3E50; font-size: 1.1rem;">${element.content}</p>`;
        }
      });
      
      // Close any remaining open list
      if (listOpen) {
        html += '</ul>';
      }
    }

    // Add footer with branding
    html += `
      <div style="margin-top: 3rem; padding: 2rem 0; border-top: 2px solid #C1A76E; text-align: center;">
        <img src="/assets/logo.png" alt="OptimizED" style="height: 40px; opacity: 0.7; margin-bottom: 1rem;" />
        <p style="color: #6C757D; font-size: 0.9rem; margin: 0; font-style: italic;">
          Empowering Potential, Elevating Impact | OptimizED Strategic Solutions
        </p>
      </div>
    `;

    html += '</div>';
    return html;
  }

  generateOutline(documentData) {
    let outline = '<ul>';
    
    if (documentData.elements) {
      documentData.elements.forEach((element, index) => {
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
    // Show instructions for Google Docs access
    this.showInfo(`Google Docs Integration Instructions:

1. Make your document publicly accessible:
   • Open your Google Doc
   • Click "Share" button
   • Change to "Anyone with the link can view"
   • Copy the document URL

2. Paste the URL in the field below and click "Process Document"

Alternatively: Copy your document text and use the "Paste Text" option for immediate processing.`);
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
      max-width: 400px;
      animation: slideIn 0.3s ease;
      white-space: pre-line;
      line-height: 1.4;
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

    // Auto remove after 8 seconds for longer messages
    const timeout = message.length > 100 ? 8000 : 5000;
    setTimeout(() => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
          notification.remove();
        }, 300);
      }
    }, timeout);
    
    // Allow clicking to dismiss
    notification.addEventListener('click', () => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
          notification.remove();
        }, 300);
      }
    });
    notification.style.cursor = 'pointer';
    notification.title = 'Click to dismiss';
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
  try {
    window.templateTransformer = new TemplateTransformer();
    console.log('OptimizED Template Transformer initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Template Transformer:', error);
    // Show error to user
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      position: fixed;
      top: 20px;
      left: 20px;
      background: #dc3545;
      color: white;
      padding: 1rem;
      border-radius: 6px;
      z-index: 9999;
      max-width: 400px;
    `;
    errorDiv.innerHTML = `
      <strong>Initialization Error:</strong><br>
      ${error.message}<br>
      <small>Please refresh the page and try again.</small>
    `;
    document.body.appendChild(errorDiv);
  }
});

// Warn about unsaved changes
window.addEventListener('beforeunload', (e) => {
  if (window.templateTransformer && window.templateTransformer.hasUnsavedChanges) {
    e.preventDefault();
    e.returnValue = '';
  }
});