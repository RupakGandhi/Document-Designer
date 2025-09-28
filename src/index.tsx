import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { serveStatic } from 'hono/cloudflare-workers'
import { renderer } from './renderer'

const app = new Hono()

// Enable CORS for API routes
app.use('/api/*', cors())
app.use('/api/*', logger())

// Serve static files
app.use('/static/*', serveStatic({ root: './public' }))
app.use('/assets/*', serveStatic({ root: './public' }))

// Use renderer for HTML pages
app.use(renderer)

// Main application route
app.get('/', (c) => {
  return c.render(
    <div class="app">
      <header class="header">
        <img src="/assets/logo.png" alt="OptimizED Strategic Solutions" class="logo" />
        <h1>OptimizED Template Transformer</h1>
        <p class="tagline">Empowering Potential, Elevating Impact</p>
      </header>
      
      <main class="main-content">
        <div class="upload-section">
          <h2>Transform Your Documents</h2>
          <p>Upload documents in any format and apply the OptimizED professional template.</p>
          
          <div class="upload-methods">
            <div class="upload-tab active" data-tab="upload">
              <h3><i class="fas fa-upload"></i> Upload File</h3>
              <div class="upload-area" id="upload-area">
                <input type="file" id="file-input" accept=".docx,.pdf,.txt" />
                <div class="upload-text">
                  <p>Drag & drop your file here or click to browse</p>
                  <p class="file-types">Supports: .docx, .pdf, .txt</p>
                </div>
              </div>
            </div>
            
            <div class="upload-tab" data-tab="paste">
              <h3><i class="fas fa-paste"></i> Paste Text</h3>
              <textarea id="text-input" placeholder="Paste your document content here..."></textarea>
            </div>
            
            <div class="upload-tab" data-tab="google">
              <h3><i class="fab fa-google-drive"></i> Google Docs</h3>
              <button id="google-auth" class="btn-primary">Connect Google Drive</button>
              <input type="url" id="google-doc-url" placeholder="Or paste Google Docs URL..." />
            </div>
          </div>
          
          <button id="process-btn" class="btn-primary">Process Document</button>
        </div>
        
        <div class="editor-section" id="editor-section" style="display: none;">
          <h2>Review & Edit</h2>
          <div class="editor-toolbar">
            <button id="save-btn" class="btn-secondary">Save Changes</button>
            <button id="download-docx-btn" class="btn-primary">Download Word</button>
            <button id="download-pdf-btn" class="btn-primary">Download PDF</button>
            <button id="reset-btn" class="btn-secondary">Reset</button>
          </div>
          <div class="editor-container">
            <div class="document-outline">
              <h3>Document Outline</h3>
              <div id="outline-content"></div>
            </div>
            <div class="editor-content">
              <div id="document-editor"></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
})

// API Routes for document processing
app.post('/api/upload', async (c) => {
  try {
    // In a real implementation, this would handle file upload
    // For now, returning a mock response
    return c.json({ 
      success: true, 
      message: 'File uploaded successfully',
      documentId: 'mock-doc-id'
    })
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500)
  }
})

app.post('/api/process-text', async (c) => {
  try {
    const { text } = await c.req.json()
    
    // Parse text into structured format
    const parsedDocument = parseTextDocument(text)
    
    return c.json({
      success: true,
      document: parsedDocument
    })
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500)
  }
})

app.get('/api/export/:format/:documentId', async (c) => {
  try {
    const format = c.req.param('format')
    const documentId = c.req.param('documentId')
    
    if (format === 'docx') {
      // Generate DOCX file
      const docxBuffer = await generateDocx(documentId)
      return new Response(docxBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': 'attachment; filename="optimized-document.docx"'
        }
      })
    } else if (format === 'pdf') {
      // Generate PDF file
      const pdfBuffer = await generatePdf(documentId)
      return new Response(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="optimized-document.pdf"'
        }
      })
    }
    
    return c.json({ success: false, error: 'Invalid format' }, 400)
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500)
  }
})

// Helper functions (to be implemented)
function parseTextDocument(text: string) {
  // Basic text parsing - detect headings, paragraphs, lists
  const lines = text.split('\n')
  const document = {
    title: '',
    elements: []
  }
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    
    // Simple heuristic for headings (lines in ALL CAPS or starting with #)
    if (line === line.toUpperCase() && line.length > 3 && line.length < 100) {
      if (!document.title) document.title = line
      document.elements.push({ type: 'heading', level: 1, content: line })
    } else if (line.startsWith('#')) {
      const level = line.match(/^#+/)?.[0].length || 1
      const content = line.replace(/^#+\s*/, '')
      document.elements.push({ type: 'heading', level, content })
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      document.elements.push({ type: 'list-item', content: line.substring(2) })
    } else {
      document.elements.push({ type: 'paragraph', content: line })
    }
  }
  
  return document
}

async function generateDocx(documentId: string) {
  // Placeholder for DOCX generation
  return new ArrayBuffer(0)
}

async function generatePdf(documentId: string) {
  // Placeholder for PDF generation using pdf-lib
  return new ArrayBuffer(0)
}

export default app
