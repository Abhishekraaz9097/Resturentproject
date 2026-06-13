# **App Name**: Permission Navigator

## Core Features:

- Error Display: Display the reported Firestore error message.
- Log Output Display: Display the console output that was part of the error, as properly formatted monospaced text.
- Source Location Finder: Automatically highlight the reported source location within the console log.
- Root Cause Analysis: Use generative AI as a tool to suggest possible causes and solutions for the permission error, referencing Firebase documentation.
- Documentation Links: Provide links to relevant Firebase documentation based on the error code.

## Style Guidelines:

- Primary color: Light desaturated red (#FF8A80) to indicate an error state.
- Background color: Very light desaturated red (#FFE0DA) to provide a clear backdrop without overwhelming the user.
- Accent color: Darker red (#D32F2F) to highlight important interactive elements.
- Body font: 'Inter' (sans-serif) for a modern, neutral, and readable interface.
- Code font: 'Source Code Pro' for accurately displaying the console output.
- Maintain a clean and organized layout to allow the console error and associated information to be easily read.
- Simple icons to indicate different sections (error details, suggested solutions, documentation links).
- Subtle transitions and animations for actions like expanding error details or displaying solutions.