# API Tester - Electron Desktop Application

A powerful Electron-based desktop application for API testing with AI-powered error analysis and automated testing capabilities.

## Features

### 🚀 Core Functionality
- **HTTP Request Testing**: Support for GET, POST, PUT, DELETE, PATCH, HEAD, and OPTIONS methods
- **Request Builder**: Intuitive interface for building HTTP requests with parameters, headers, body, and authentication
- **Response Viewer**: Formatted display of response data (JSON, XML, HTML, images, text)
- **Error Analysis**: AI-powered error analysis using Gemini 2.5 Flash model

### 🔧 Advanced Features
- **Test Automation**: Save and organize tests for repeated execution
- **Batch Testing**: Run multiple tests simultaneously with comprehensive reporting
- **History Management**: Automatic saving of all requests with filtering capabilities
- **Import/Export**: Collection management with JSON export/import
- **Authentication**: Support for Basic Auth, Bearer Token, and API Key authentication
- **SQLite Storage**: Local database for persistent data storage

### 🎨 User Interface
- **Modern Design**: Dark theme with professional UI
- **Responsive Layout**: Optimized for different screen sizes
- **Syntax Highlighting**: Code highlighting for JSON, XML, and other formats
- **Real-time Updates**: Live preview of request/response data
- **Toast Notifications**: User-friendly feedback system

### 🤖 AI Integration
- **Error Analysis**: Detailed error explanation and resolution suggestions
- **Smart Collections**: AI-generated test collections
- **Automated Documentation**: Generate comprehensive API documentation

## Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd apitester
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Gemini API** (Optional but recommended):
   - Get your Gemini API key from [Google AI Studio](https://aistudio.google.com/)
   - Set it in the application settings

## Usage

### Development Mode
```bash
npm run dev
```

### Production Build
```bash
npm run build
```

### Start Application
```bash
npm start
```

## Configuration

### Gemini API Setup
1. Open the application
2. Click on "Settings" in the sidebar
3. Enter your Gemini API key
4. Save settings

The API key is required for:
- AI-powered error analysis
- Smart error resolution suggestions
- Automated collection generation

### Request Timeout
Default timeout is 30 seconds. You can modify this in settings (1-300 seconds).

## File Structure

```
apitester/
├── src/
│   ├── main.js              # Main Electron process
│   ├── preload.js           # Preload script for security
│   ├── database.js          # SQLite database management
│   ├── renderer/
│   │   ├── index.html       # Main UI
│   │   ├── styles.css       # Application styles
│   │   └── app.js           # Frontend logic
│   └── assets/
│       └── icon.png         # Application icon
├── package.json             # Dependencies and scripts
└── README.md               # This file
```

## Database Schema

The application uses SQLite with the following tables:

### request_history
- `id`: Primary key
- `method`: HTTP method
- `url`: Request URL
- `headers`: JSON string of headers
- `body`: Request body
- `params`: JSON string of parameters
- `response`: JSON string of response data
- `timestamp`: Request timestamp
- `duration`: Response time in milliseconds

### saved_tests
- `id`: Primary key
- `name`: Test name
- `description`: Test description
- `request_data`: JSON string of request configuration
- `created_at`: Creation timestamp
- `updated_at`: Last update timestamp
- `tags`: JSON array of tags

### batch_results
- `id`: Primary key
- `batch_name`: Batch execution name
- `test_ids`: JSON array of test IDs
- `results`: JSON string of batch results
- `created_at`: Execution timestamp

## API Endpoints Testing

### Supported Authentication Methods
1. **No Authentication**
2. **Basic Authentication**: Username/password
3. **Bearer Token**: JWT or API tokens
4. **API Key**: Header or query parameter based

### Request Body Types
- **None**: For GET requests
- **JSON**: Application/json content type
- **Text**: Plain text content
- **Form Data**: URL-encoded form data

### Response Formats
- **JSON**: Syntax highlighted and formatted
- **HTML**: Rendered in iframe
- **XML**: Syntax highlighted
- **Images**: Direct display
- **Text**: Plain text display

## Keyboard Shortcuts

- `Ctrl/Cmd + Enter`: Send request
- `Ctrl/Cmd + S`: Save current test
- `Ctrl/Cmd + N`: New request

## Error Handling

The application provides comprehensive error handling:

1. **Network Errors**: Connection timeouts, DNS resolution failures
2. **HTTP Errors**: 4xx and 5xx status codes with detailed analysis
3. **Parsing Errors**: Invalid JSON or malformed responses
4. **Authentication Errors**: Invalid credentials or expired tokens

When an error occurs, the AI analysis feature can provide:
- Detailed explanation of the error
- Possible root causes
- Step-by-step resolution guide
- Prevention recommendations

## Export Features

### Test Collection Export
Export your saved tests as:
- **JSON Format**: For backup and sharing
- **HTML Collection**: Standalone test runner

### HTML Collection Features
The generated HTML collection includes:
- Standalone test execution
- Response visualization
- Mobile-responsive design
- No external dependencies

## Performance Features

- **Request Caching**: Intelligent caching of responses
- **Batch Optimization**: Parallel execution of batch tests
- **Memory Management**: Efficient handling of large responses
- **Background Processing**: Non-blocking UI operations

## Security Features

- **Context Isolation**: Secure Electron configuration
- **API Key Storage**: Encrypted local storage
- **Input Validation**: Comprehensive request validation
- **CORS Handling**: Proper cross-origin request management

## Troubleshooting

### Common Issues

1. **Gemini API Not Working**:
   - Verify API key is correct
   - Check internet connection
   - Ensure API quotas are not exceeded

2. **Database Errors**:
   - Check file permissions
   - Clear application data if corrupted
   - Restart the application

3. **Request Failures**:
   - Verify URL format
   - Check authentication credentials
   - Review request headers and body

### Reset Application Data
Delete the application data folder:
- **Windows**: `%APPDATA%/api-tester-electron`
- **macOS**: `~/Library/Application Support/api-tester-electron`
- **Linux**: `~/.config/api-tester-electron`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License - see LICENSE file for details.

## Support

For issues and feature requests, please create an issue in the repository.

---

**Note**: This application requires an active internet connection for AI features and external API testing. The Gemini API key is optional but highly recommended for the best experience.
