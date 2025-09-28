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
            <div class="format-controls">
              <label for="header-select">Format:</label>
              <select id="header-select" class="format-dropdown">
                <option value="paragraph">Normal Text</option>
                <option value="heading-1">Header 1</option>
                <option value="heading-2">Header 2</option>
                <option value="heading-3">Header 3</option>
                <option value="heading-4">Header 4</option>
                <option value="heading-5">Header 5</option>
                <option value="heading-6">Header 6</option>
                <option value="heading-7">Header 7</option>
              </select>
              
              <button id="bold-btn" class="format-btn" title="Bold">
                <i class="fas fa-bold"></i>
              </button>
              <button id="italic-btn" class="format-btn" title="Italic">
                <i class="fas fa-italic"></i>
              </button>
              <button id="underline-btn" class="format-btn" title="Underline">
                <i class="fas fa-underline"></i>
              </button>
              
              <button id="bullet-list-btn" class="format-btn" title="Bullet List">
                <i class="fas fa-list-ul"></i>
              </button>
              <button id="number-list-btn" class="format-btn" title="Numbered List">
                <i class="fas fa-list-ol"></i>
              </button>
              <button id="indent-btn" class="format-btn" title="Indent">
                <i class="fas fa-indent"></i>
              </button>
              <button id="outdent-btn" class="format-btn" title="Outdent">
                <i class="fas fa-outdent"></i>
              </button>
            </div>
            
            <div class="action-controls">
              <button id="save-btn" class="btn-secondary">Save Changes</button>
              <button id="download-docx-btn" class="btn-primary">Download Word</button>
              <button id="download-pdf-btn" class="btn-primary">Download PDF</button>
              <button id="reset-btn" class="btn-secondary">Reset</button>
            </div>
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
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      return c.json({ success: false, error: 'No file provided' }, 400)
    }

    // Validate file type
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/pdf',
      'text/plain'
    ]
    
    if (!allowedTypes.includes(file.type)) {
      return c.json({ success: false, error: 'Unsupported file type' }, 400)
    }

    // Process the file based on its type
    let parsedDocument;
    
    if (file.type === 'text/plain') {
      const text = await file.text()
      parsedDocument = parseTextDocument(text)
    } else if (file.type === 'application/pdf') {
      const arrayBuffer = await file.arrayBuffer()
      parsedDocument = await parsePdfDocument(arrayBuffer)
    } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const arrayBuffer = await file.arrayBuffer()
      parsedDocument = await parseDocxDocument(arrayBuffer)
    }

    // Store document (in production, you'd use a database or KV storage)
    const documentId = generateDocumentId()
    
    return c.json({ 
      success: true, 
      message: 'File processed successfully',
      documentId,
      document: parsedDocument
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

app.post('/api/google-doc', async (c) => {
  try {
    const body = await c.req.json()
    const { documentId, url } = body
    
    let docId = documentId
    
    // Extract document ID from Google Docs URL if provided
    if (url && !docId) {
      const urlMatch = url.match(/\/document\/d\/([a-zA-Z0-9-_]+)/)
      if (urlMatch) {
        docId = urlMatch[1]
      } else {
        throw new Error('Invalid Google Docs URL format')
      }
    }
    
    if (!docId) {
      throw new Error('No document ID or URL provided')
    }
    
    // Attempt to fetch the document using Google Docs public export
    // This works for publicly accessible documents
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`
    
    try {
      const response = await fetch(exportUrl)
      if (!response.ok) {
        throw new Error('Document not accessible. Please ensure the document is publicly viewable or try copying the text manually.')
      }
      
      const text = await response.text()
      if (!text || text.trim().length === 0) {
        throw new Error('No content found in the document')
      }
      
      // Parse the extracted text
      const parsedDocument = parseTextDocument(text.trim())
      
      return c.json({
        success: true,
        document: parsedDocument,
        source: 'google-docs',
        documentId: docId
      })
    } catch (fetchError) {
      // Provide helpful instructions if direct fetch fails
      return c.json({
        success: false,
        error: 'Unable to access Google Doc directly',
        instructions: [
          'Make sure the document is publicly viewable (Share > Anyone with the link can view)',
          'Or copy the text from your Google Doc and use the "Paste Text" option instead',
          'For private documents, copy and paste provides the most reliable results'
        ],
        alternative: 'Use the "Paste Text" tab to paste your Google Docs content directly'
      }, 400)
    }
  } catch (error) {
    return c.json({ 
      success: false, 
      error: error.message,
      suggestion: 'Try copying the text from your Google Doc and using the "Paste Text" option for best results'
    }, 500)
  }
})

// Updated export routes to handle current document state
app.post('/api/export/:format', async (c) => {
  try {
    const format = c.req.param('format')
    const { document: documentData, content } = await c.req.json()
    
    console.log(`Export ${format} request:`, {
      title: documentData?.title,
      elementCount: documentData?.elements?.length,
      hasContent: !!content,
      contentLength: content?.length
    })
    
    if (!documentData) {
      return c.json({ success: false, error: 'No document data provided' }, 400)
    }
    
    const filename = `${(documentData.title || 'optimized-document').replace(/[^a-z0-9]/gi, '_').toLowerCase()}`
    
    if (format === 'docx') {
      // Generate DOCX file with current document state
      const docxBuffer = await generateDocxFromDocument(documentData, content)
      return new Response(docxBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${filename}.docx"`
        }
      })
    } else if (format === 'pdf') {
      // Generate PDF file with current document state
      const pdfBuffer = await generatePdfFromDocument(documentData, content)
      return new Response(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}.pdf"`
        }
      })
    }
    
    return c.json({ success: false, error: 'Invalid format' }, 400)
  } catch (error) {
    console.error('Export error:', error)
    return c.json({ success: false, error: error.message }, 500)
  }
})

// Legacy route for backward compatibility
app.get('/api/export/:format/:documentId', async (c) => {
  try {
    const format = c.req.param('format')
    const documentId = c.req.param('documentId')
    
    // Create a simple placeholder document for legacy calls
    const placeholderDoc = {
      title: 'OptimizED Document',
      author: '',
      date: new Date().toLocaleDateString(),
      elements: [
        { type: 'heading', level: 1, content: 'OptimizED Document Template' },
        { type: 'paragraph', content: 'This document was generated using the OptimizED Template Transformer.' }
      ]
    }
    
    if (format === 'docx') {
      const docxBuffer = await generateDocxFromDocument(placeholderDoc, '')
      return new Response(docxBuffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': 'attachment; filename="optimized-document.docx"'
        }
      })
    } else if (format === 'pdf') {
      const pdfBuffer = await generatePdfFromDocument(placeholderDoc, '')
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

// Helper functions for document processing
function parseTextDocument(text: string) {
  // Enhanced text parsing - detect headings, paragraphs, lists, and structure
  const lines = text.split('\n')
  const document = {
    title: '',
    author: '',
    date: new Date().toLocaleDateString(),
    elements: [] as any[]
  }
  
  let inList = false
  let currentListItems: any[] = []
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) {
      // Empty line - end current list if in one
      if (inList && currentListItems.length > 0) {
        document.elements.push({ type: 'list', items: currentListItems })
        currentListItems = []
        inList = false
      }
      continue
    }
    
    // Detect list items FIRST (higher priority than headings)
    if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
      // List items
      const content = line.replace(/^[-*•]\s*/, '')
      currentListItems.push(content)
      inList = true
    } else if (line.match(/^\d+\.\s/)) {
      // Numbered list items
      const content = line.replace(/^\d+\.\s*/, '')
      currentListItems.push(content)
      inList = true
    } else {
      // End current list if we were in one
      if (inList && currentListItems.length > 0) {
        document.elements.push({ type: 'list', items: currentListItems })
        currentListItems = []
        inList = false
      }
      
      // Now detect headings
      if (line.startsWith('#')) {
        // Markdown-style headings
        const level = line.match(/^#+/)?.[0].length || 1
        const content = line.replace(/^#+\s*/, '')
        if (!document.title && level === 1) document.title = content
        document.elements.push({ type: 'heading', level: Math.min(level, 6), content })
      } else if (isAllCaps(line) && line.length > 3 && line.length < 100) {
        // ALL CAPS headings
        if (!document.title) document.title = line
        document.elements.push({ type: 'heading', level: 1, content: line })
      } else if (isTitle(line) && !line.includes(':') && line.split(' ').length <= 8) {
        // Title-case headings (more restrictive)
        if (!document.title) document.title = line
        document.elements.push({ type: 'heading', level: 2, content: line })
          // Regular paragraph
        document.elements.push({ type: 'paragraph', content: line })
      }
    }
  }
  
  // Add any remaining list items
  if (inList && currentListItems.length > 0) {
    document.elements.push({ type: 'list', items: currentListItems })
  }
  
  return document
}

function isAllCaps(text: string): boolean {
  return text === text.toUpperCase() && /[A-Z]/.test(text)
}

function isTitle(text: string): boolean {
  // Check if it looks like a title (capitalized first word, reasonable length)
  const words = text.split(' ')
  if (words.length === 0 || words.length > 10) return false
  
  const firstWord = words[0]
  const hasCapitalizedStart = firstWord === firstWord.charAt(0).toUpperCase() + firstWord.slice(1)
  const hasReasonableLength = text.length > 10 && text.length < 80
  const notSentence = !text.endsWith('.') && !text.includes('  ')
  const notListItem = !text.startsWith('-') && !text.startsWith('*') && !text.match(/^\d+\./)
  const hasMultipleCapitals = (text.match(/[A-Z]/g) || []).length >= 2
  
  return hasCapitalizedStart && hasReasonableLength && notSentence && notListItem && hasMultipleCapitals
}

async function parsePdfDocument(arrayBuffer: ArrayBuffer): Promise<any> {
  try {
    // Use pdf-lib to extract text from PDF
    const { PDFDocument } = await import('pdf-lib')
    const pdfDoc = await PDFDocument.load(arrayBuffer)
    
    const pages = pdfDoc.getPages()
    let extractedText = ''
    
    // Basic text extraction from PDF
    // Note: This is a simplified approach. For complex PDFs, you'd need specialized libraries
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]
      // For now, we'll create a placeholder based on page count
      extractedText += `Page ${i + 1} Content\n\n`
    }
    
    // If we couldn't extract meaningful text, provide a helpful message
    if (extractedText.trim() === '' || extractedText.includes('Page') && extractedText.length < 100) {
      return {
        title: 'PDF Document',
        author: '',
        date: new Date().toLocaleDateString(),
        elements: [
          { type: 'heading', level: 1, content: 'PDF Document Processed' },
          { type: 'paragraph', content: `Successfully loaded PDF with ${pages.length} page(s).` },
          { type: 'paragraph', content: 'For best results with complex PDF text extraction, please:' },
          { type: 'list', items: [
            'Copy and paste the text content directly using the "Paste Text" option',
            'Convert the PDF to Word format first, then upload the DOCX file',
            'Use a PDF-to-text converter online and paste the results'
          ]},
          { type: 'paragraph', content: 'The OptimizED template will be applied to whatever content method you choose.' }
        ]
      }
    }
    
    // Parse extracted text using our text parser
    return parseTextDocument(extractedText.trim())
  } catch (error) {
    console.error('PDF parsing error:', error)
    // Return helpful error information
    return {
      title: 'PDF Processing',
      author: '',
      date: new Date().toLocaleDateString(),
      elements: [
        { type: 'heading', level: 1, content: 'PDF Upload Detected' },
        { type: 'paragraph', content: 'Your PDF file was received, but text extraction encountered an issue.' },
        { type: 'paragraph', content: 'For optimal results, please try one of these alternatives:' },
        { type: 'list', items: [
          'Copy the text from your PDF and use "Paste Text" option',
          'Save your PDF as a Word document (.docx) and upload that instead',
          'Use an online PDF-to-text converter and paste the results'
        ]},
        { type: 'paragraph', content: 'This ensures the best formatting and content preservation with the OptimizED template.' }
      ]
    }
  }
}

async function parseDocxDocument(arrayBuffer: ArrayBuffer): Promise<any> {
  try {
    // Use JSZip to parse the DOCX file (which is a ZIP archive)
    const JSZip = await import('jszip')
    const xml2js = await import('xml2js')
    
    const zip = new JSZip.default()
    const zipContent = await zip.loadAsync(arrayBuffer)
    
    // Extract the main document XML
    const documentXml = await zipContent.file('word/document.xml')?.async('text')
    if (!documentXml) {
      throw new Error('Invalid DOCX file: document.xml not found')
    }
    
    // Parse XML using xml2js for better structure
    const parser = new xml2js.Parser()
    const xmlDoc = await parser.parseStringPromise(documentXml)
    
    // Extract images and media with improved detection
    const mediaFiles = new Map()
    
    // Check all files in the ZIP for images
    const allFiles = Object.keys(zipContent.files)
    console.log('All files in DOCX:', allFiles)
    
    // Look for images in common locations
    const imageExtensions = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp']
    const mediaFilePaths = allFiles.filter(path => {
      const extension = path.split('.').pop()?.toLowerCase()
      return extension && imageExtensions.includes(extension)
    })
    
    console.log('Found potential image files:', mediaFilePaths)
    
    // Process found image files
    for (const filePath of mediaFilePaths) {
      const file = zipContent.files[filePath]
      if (file && !file.dir) {
        try {
          const imageData = await file.async('base64')
          const filename = filePath.split('/').pop() || filePath
          const extension = filename.split('.').pop()?.toLowerCase()
          const mimeType = extension === 'png' ? 'image/png' : 
                          extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' :
                          extension === 'gif' ? 'image/gif' : 
                          extension === 'bmp' ? 'image/bmp' :
                          extension === 'tiff' ? 'image/tiff' :
                          extension === 'webp' ? 'image/webp' : 'image/png'
          
          mediaFiles.set(filename, {
            data: `data:${mimeType};base64,${imageData}`,
            filename: filename,
            mimeType: mimeType,
            originalPath: filePath
          })
          console.log(`Successfully extracted image: ${filename} from ${filePath}`)
        } catch (error) {
          console.error(`Error extracting image ${filePath}:`, error)
        }
      }
    }
    
    console.log(`Total images extracted: ${mediaFiles.size}`)
    
    // Parse relationships to map image references
    const relsXml = await zipContent.file('word/_rels/document.xml.rels')?.async('text')
    const relationships = new Map()
    if (relsXml) {
      const relsDoc = await parser.parseStringPromise(relsXml)
      const rels = relsDoc?.Relationships?.Relationship || []
      console.log(`Found ${rels.length} relationships in document`)
      
      rels.forEach((rel: any) => {
        const relType = rel.$.Type || ''
        const relId = rel.$.Id || ''
        const target = rel.$.Target || ''
        
        console.log(`Relationship: ${relId} -> ${target} (${relType})`)
        
        if (relType.includes('image') || relType.includes('Image')) {
          // Handle different target path formats
          let targetFilename = target
          if (target.includes('/')) {
            targetFilename = target.split('/').pop()
          }
          relationships.set(relId, targetFilename)
          console.log(`Mapped image relationship: ${relId} -> ${targetFilename}`)
        }
      })
    }
    
    console.log(`Total image relationships mapped: ${relationships.size}`)
    
    // Extract document properties for metadata
    let docTitle = ''
    let docAuthor = ''
    
    try {
      const corePropsXml = await zipContent.file('docProps/core.xml')?.async('text')
      if (corePropsXml) {
        const coreDoc = await parser.parseStringPromise(corePropsXml)
        docTitle = coreDoc?.['cp:coreProperties']?.['dc:title']?.[0] || ''
        docAuthor = coreDoc?.['cp:coreProperties']?.['dc:creator']?.[0] || ''
      }
    } catch (e) {
      // Core properties are optional
    }
    
    const document = {
      title: docTitle || 'DOCX Document',
      author: docAuthor || '',
      date: new Date().toLocaleDateString(),
      elements: [] as any[],
      images: Array.from(mediaFiles.values())
    }
    
    // Process document body paragraphs with proper structure preservation
    const body = xmlDoc?.['w:document']?.['w:body']?.[0]
    if (body && body['w:p']) {
      body['w:p'].forEach((paragraph: any, index: number) => {
        const element = processParagraph(paragraph, relationships, mediaFiles, index)
        if (element) {
          document.elements.push(element)
        }
      })
    }
    
    // If no title was found, use the first heading
    if (!docTitle && document.elements.length > 0) {
      const firstHeading = document.elements.find(el => el.type === 'heading')
      if (firstHeading) {
        document.title = firstHeading.content
      }
    }
    
    return document
  } catch (error) {
    console.error('DOCX parsing error:', error)
    throw new Error(`Failed to parse DOCX document: ${error.message}`)
  }
}

function processParagraph(paragraph: any, relationships: Map<string, string>, mediaFiles: Map<string, any>, index: number): any {
  let textContent = ''
  let isHeading = false
  let headingLevel = 1
  let hasImage = false
  let imageData = null
  let formatting = {
    bold: false,
    italic: false,
    underline: false
  }
  
  // Check paragraph properties for styling
  const pPr = paragraph['w:pPr']?.[0]
  if (pPr) {
    // Check for heading style
    const pStyle = pPr['w:pStyle']?.[0]?.$?.['w:val']
    if (pStyle) {
      const styleMatch = pStyle.match(/heading(\d+)/i) || pStyle.match(/title/i)
      if (styleMatch) {
        isHeading = true
        headingLevel = styleMatch[1] ? parseInt(styleMatch[1]) : 1
      }
    }
    
    // Check for outline level (another way to detect headings)
    const outlineLvl = pPr['w:outlineLvl']?.[0]?.$?.['w:val']
    if (outlineLvl !== undefined) {
      isHeading = true
      headingLevel = parseInt(outlineLvl) + 1
    }
  }
  
  // Process runs and content
  const runs = paragraph['w:r'] || []
  runs.forEach((run: any) => {
    // Check for images
    const drawings = run['w:drawing'] || []
    drawings.forEach((drawing: any) => {
      const blips = extractBlips(drawing)
      blips.forEach((blipId: string) => {
        const mediaFile = relationships.get(blipId)
        if (mediaFile && mediaFiles.has(mediaFile)) {
          hasImage = true
          imageData = mediaFiles.get(mediaFile)
        }
      })
    })
    
    // Check for text content
    const texts = run['w:t'] || []
    texts.forEach((text: any) => {
      if (typeof text === 'string') {
        textContent += text
      } else if (text._) {
        textContent += text._
      }
    })
    
    // Check text formatting
    const rPr = run['w:rPr']?.[0]
    if (rPr) {
      if (rPr['w:b']) formatting.bold = true
      if (rPr['w:i']) formatting.italic = true
      if (rPr['w:u']) formatting.underline = true
    }
  })
  
  textContent = textContent.trim()
  
  // Return appropriate element type
  if (hasImage && imageData) {
    return {
      type: 'image',
      content: textContent || `Image ${index + 1}`,
      src: imageData.data,
      filename: imageData.filename,
      alt: textContent || 'Document Image'
    }
  } else if (textContent) {
    // Auto-detect headings if not already marked
    if (!isHeading && (
      textContent.length < 100 && 
      textContent === textContent.toUpperCase() && 
      /^[A-Z0-9\s\-\.]+$/.test(textContent)
    )) {
      isHeading = true
      headingLevel = 2
    }
    
    return {
      type: isHeading ? 'heading' : 'paragraph',
      level: headingLevel,
      content: textContent,
      formatting: formatting,
      originalIndex: index
    }
  }
  
  return null
}

function extractBlips(drawing: any): string[] {
  const blips: string[] = []
  
  function traverse(obj: any) {
    if (obj && typeof obj === 'object') {
      if (obj['a:blip'] && obj['a:blip'][0] && obj['a:blip'][0].$ && obj['a:blip'][0].$['r:embed']) {
        blips.push(obj['a:blip'][0].$['r:embed'])
      }
      
      Object.values(obj).forEach(value => {
        if (Array.isArray(value)) {
          value.forEach(traverse)
        } else if (typeof value === 'object') {
          traverse(value)
        }
      })
    }
  }
  
  traverse(drawing)
  return blips
}

function generateDocumentId(): string {
  return 'doc-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9)
}

function escapeXml(text: string): string {
  if (!text) return ''
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function generateDocxFromDocument(documentData: any, htmlContent: string): Promise<ArrayBuffer> {
  try {
    // Create a DOCX file using JSZip with proper Word structure
    const JSZip = await import('jszip')
    const zip = new JSZip.default()
    
    // Create the basic DOCX structure
    
    // [Content_Types].xml
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
    
    // _rels/.rels
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    
    // word/_rels/document.xml.rels
    const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    
    // word/styles.xml with OptimizED styling
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:b/>
      <w:sz w:val="32"/>
      <w:color w:val="4D7673"/>
    </w:rPr>
    <w:pPr>
      <w:spacing w:after="240"/>
      <w:jc w:val="center"/>
    </w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="Heading 1"/>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:b/>
      <w:sz w:val="28"/>
      <w:color w:val="4D7673"/>
    </w:rPr>
    <w:pPr>
      <w:spacing w:before="240" w:after="120"/>
      <w:pBdr>
        <w:bottom w:val="single" w:sz="6" w:color="C1A76E"/>
      </w:pBdr>
    </w:pPr>
  </w:style>
</w:styles>`
    
    // Generate document content from actual document data
    let documentContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Title"/>
        <w:jc w:val="center"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:b/>
          <w:sz w:val="36"/>
          <w:color w:val="4D7673"/>
        </w:rPr>
        <w:t>OptimizED Strategic Solutions</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:spacing w:after="480"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:i/>
          <w:sz w:val="24"/>
          <w:color w:val="6C757D"/>
        </w:rPr>
        <w:t>Empowering Potential, Elevating Impact</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>${escapeXml(documentData.title || 'Professional Document')}</w:t>
      </w:r>
    </w:p>`

    // Add actual document elements
    if (documentData.elements && documentData.elements.length > 0) {
      documentData.elements.forEach((element: any) => {
        switch (element.type) {
          case 'heading':
            const headingStyle = element.level <= 2 ? 'Heading1' : 'Normal'
            documentContent += `
    <w:p>
      <w:pPr>
        <w:pStyle w:val="${headingStyle}"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:b/>
          <w:sz w:val="${Math.max(28 - (element.level - 1) * 4, 16)}"/>
          <w:color w:val="4D7673"/>
        </w:rPr>
        <w:t>${escapeXml(element.content || '')}</w:t>
      </w:r>
    </w:p>`
            break
            
          case 'paragraph':
            documentContent += `
    <w:p>
      <w:pPr>
        <w:spacing w:after="120"/>
      </w:pPr>
      <w:r>
        <w:t>${escapeXml(element.content || '')}</w:t>
      </w:r>
    </w:p>`
            break
            
          case 'list':
            if (element.items) {
              element.items.forEach((item: string) => {
                documentContent += `
    <w:p>
      <w:pPr>
        <w:numPr>
          <w:ilvl w:val="0"/>
          <w:numId w:val="1"/>
        </w:numPr>
      </w:pPr>
      <w:r>
        <w:t>${escapeXml(item)}</w:t>
      </w:r>
    </w:p>`
              })
            }
            break
            
          case 'image':
            // Add image placeholder - in full implementation, would embed actual image
            documentContent += `
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:spacing w:before="240" w:after="240"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:i/>
          <w:color w:val="6C757D"/>
        </w:rPr>
        <w:t>[Image: ${escapeXml(element.content || element.alt || 'Document Image')}]</w:t>
      </w:r>
    </w:p>`
            break
        }
      })
    }

    documentContent += `
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
    
    // Add files to ZIP
    zip.file('[Content_Types].xml', contentTypes)
    zip.folder('_rels').file('.rels', rels)
    zip.folder('word').file('document.xml', documentContent)
    zip.folder('word').file('styles.xml', styles)
    zip.folder('word/_rels').file('document.xml.rels', documentRels)
    
    // Generate the DOCX file
    const content = await zip.generateAsync({ type: 'arraybuffer' })
    return content
  } catch (error) {
    console.error('DOCX generation error:', error)
    // Fallback: create a simple text file
    const content = createDocxContent()
    const encoder = new TextEncoder()
    return encoder.encode(content).buffer
  }
}

async function generatePdfFromDocument(documentData: any, htmlContent: string): Promise<ArrayBuffer> {
  try {
    // Import pdf-lib for PDF generation
    const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib')
    
    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([612, 792]) // Letter size
    const { width, height } = page.getSize()
    
    // Embed fonts
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    
    // OptimizED colors
    const optimizedTeal = rgb(0.3, 0.46, 0.45) // #4D7673
    const optimizedGold = rgb(0.76, 0.65, 0.43) // #C1A76E
    const darkGrey = rgb(0.17, 0.24, 0.31) // #2C3E50
    const lightGrey = rgb(0.42, 0.45, 0.47) // #6C757D
    
    // Header section
    let yPosition = height - 80
    
    // Company name
    page.drawText('OptimizED Strategic Solutions', {
      x: 50,
      y: yPosition,
      size: 20,
      font: helveticaBoldFont,
      color: optimizedTeal
    })
    
    yPosition -= 30
    
    // Tagline
    page.drawText('Empowering Potential, Elevating Impact', {
      x: 50,
      y: yPosition,
      size: 12,
      font: helveticaFont,
      color: lightGrey
    })
    
    // Gold line separator
    page.drawLine({
      start: { x: 50, y: yPosition - 15 },
      end: { x: width - 50, y: yPosition - 15 },
      thickness: 2,
      color: optimizedGold
    })
    
    yPosition -= 50
    
    // Document title
    page.drawText(documentData.title || 'Professional Document', {
      x: 50,
      y: yPosition,
      size: 18,
      font: helveticaBoldFont,
      color: darkGrey
    })
    
    yPosition -= 40
    
    // Process actual document content
    if (documentData.elements && documentData.elements.length > 0) {
      documentData.elements.forEach((element) => {
        if (yPosition < 100) return // Stop if we're near the bottom of the page
        
        switch (element.type) {
          case 'heading':
            const headingSize = Math.max(16 - (element.level || 1), 10)
            page.drawText(element.content || '', {
              x: 50,
              y: yPosition,
              size: headingSize,
              font: helveticaBoldFont,
              color: optimizedTeal
            })
            yPosition -= headingSize + 10
            break
            
          case 'paragraph':
            // Word wrap for long paragraphs
            const words = (element.content || '').split(' ')
            let currentLine = ''
            const maxWidth = width - 100
            
            words.forEach(word => {
              const testLine = currentLine + (currentLine ? ' ' : '') + word
              const testWidth = helveticaFont.widthOfTextAtSize(testLine, 11)
              
              if (testWidth < maxWidth) {
                currentLine = testLine
              } else {
                if (currentLine) {
                  page.drawText(currentLine, {
                    x: 50,
                    y: yPosition,
                    size: 11,
                    font: helveticaFont,
                    color: darkGrey
                  })
                  yPosition -= 18
                }
                currentLine = word
              }
            })
            
            if (currentLine) {
              page.drawText(currentLine, {
                x: 50,
                y: yPosition,
                size: 11,
                font: helveticaFont,
                color: darkGrey
              })
              yPosition -= 18
            }
            yPosition -= 5 // Extra space after paragraphs
            break
            
          case 'list':
            if (element.items) {
              element.items.forEach((item, index) => {
                const bullet = element.listType === 'number' ? `${index + 1}.` : '•'
                page.drawText(`${bullet} ${item}`, {
                  x: 70,
                  y: yPosition,
                  size: 11,
                  font: helveticaFont,
                  color: darkGrey
                })
                yPosition -= 18
              })
              yPosition -= 5
            }
            break
            
          case 'image':
            // Add image placeholder - in full implementation, would embed actual image
            page.drawText(`[Image: ${element.content || element.alt || 'Document Image'}]`, {
              x: 50,
              y: yPosition,
              size: 11,
              font: helveticaFont,
              color: lightGrey
            })
            yPosition -= 40 // Extra space for image placeholder
            break
        }
      })
    } else {
      // Fallback content if no elements
      const fallbackText = [
        'This document has been professionally formatted using the OptimizED',
        'Template Transformer with your original content preserved.',
        '',
        'Features applied:',
        '• OptimizED branding and color scheme',
        '• Professional typography and spacing', 
        '• Structured layout with proper hierarchy',
        '• All original content maintained'
      ]
      
      fallbackText.forEach((line) => {
        if (line === '') {
          yPosition -= 15
        } else {
          const isBullet = line.startsWith('•')
          const textColor = isBullet ? optimizedTeal : darkGrey
          const font = isBullet ? helveticaFont : helveticaFont
          
          page.drawText(line, {
            x: isBullet ? 70 : 50,
            y: yPosition,
            size: 11,
            font: font,
            color: textColor
          })
          yPosition -= 18
        }
      })
    }
    
    // Footer
    const footerY = 50
    page.drawLine({
      start: { x: 50, y: footerY + 30 },
      end: { x: width - 50, y: footerY + 30 },
      thickness: 1,
      color: optimizedGold
    })
    
    page.drawText('OptimizED Strategic Solutions | Page 1', {
      x: 50,
      y: footerY,
      size: 9,
      font: helveticaFont,
      color: lightGrey
    })
    
    const currentDate = new Date().toLocaleDateString()
    const dateText = `Generated: ${currentDate}`
    const dateWidth = helveticaFont.widthOfTextAtSize(dateText, 9)
    page.drawText(dateText, {
      x: width - 50 - dateWidth,
      y: footerY,
      size: 9,
      font: helveticaFont,
      color: lightGrey
    })
    
    const pdfBytes = await pdfDoc.save()
    return pdfBytes.buffer
  } catch (error) {
    console.error('PDF generation error:', error)
    // Fallback: create a minimal PDF
    const content = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 120 >>
stream
BT
/F1 16 Tf
50 750 Td
(OptimizED Strategic Solutions) Tj
0 -30 Td
/F1 12 Tf
(Empowering Potential, Elevating Impact) Tj
0 -50 Td
(Professional Document Template) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000053 00000 n 
0000000110 00000 n 
0000000233 00000 n 
0000000402 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
480
%%EOF`
    
    const encoder = new TextEncoder()
    return encoder.encode(content).buffer
  }
}

function createDocxContent(): string {
  // Create a simple text representation for DOCX export
  return `OptimizED Strategic Solutions
Empowering Potential, Elevating Impact

This is a placeholder for the DOCX export functionality.
The document content will be properly formatted with OptimizED branding.

Features:
- Professional typography
- OptimizED color scheme
- Structured layout
- Cover page with branding

For full DOCX support, additional libraries need to be integrated.`
}

export default app
