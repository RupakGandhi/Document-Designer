import { jsxRenderer } from 'hono/jsx-renderer'

export const renderer = jsxRenderer(({ children }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>OptimizED Template Transformer</title>
        
        {/* External CSS Libraries */}
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet" />
        
        {/* Google Fonts */}
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Lato:wght@300;400;600;700&display=swap" rel="stylesheet" />
        
        {/* Custom CSS */}
        <link href="/static/css/styles.css" rel="stylesheet" />
        
        {/* Configure Tailwind with OptimizED colors */}
        <script dangerouslySetInnerHTML={{
          __html: `
            tailwind.config = {
              theme: {
                extend: {
                  colors: {
                    'optimized-teal': '#4D7673',
                    'optimized-gold': '#C1A76E',
                    'optimized-light': '#F8F9FA',
                    'optimized-dark': '#2C3E50'
                  },
                  fontFamily: {
                    'serif': ['Playfair Display', 'serif'],
                    'sans': ['Lato', 'sans-serif']
                  }
                }
              }
            }
          `
        }} />
      </head>
      <body class="bg-optimized-light font-sans">
        {children}
        
        {/* External JavaScript Libraries */}
        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js"></script>
        
        {/* Custom JavaScript */}
        <script src="/static/js/app.js"></script>
      </body>
    </html>
  )
})
