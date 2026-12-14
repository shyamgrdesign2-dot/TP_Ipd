import React from "react";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import {
  TesseractThemeProvider,
  TooltipProvider,
  Button,
  Badge,
  Alert,
  Divider,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@dhspl-tatvacare/tesseract-ui";

/**
 * Standalone sanity check for the private GitHub Packages design system
 * `@dhspl-tatvacare/tesseract-ui`. Route: /tesseract-demo
 * Scoped provider + styles so it doesn't touch the rest of the app's theming.
 */
const TesseractDemo = () => {
  return (
    <TesseractThemeProvider colorScheme="light">
      <TooltipProvider>
        <div style={{ padding: 32, maxWidth: 720, margin: "0 auto" }}>
          <h2 style={{ marginBottom: 4 }}>Tesseract UI</h2>
          <p style={{ color: "#667085", marginBottom: 24 }}>
            Rendered from <code>@dhspl-tatvacare/tesseract-ui</code> (GitHub
            Packages). If you can see styled components below, the private
            package is installed and wired correctly.
          </p>

          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
              marginBottom: 20,
            }}
          >
            <Button>Primary Button</Button>
            <Badge>Badge</Badge>
          </div>

          <Alert>Design-system Alert component.</Alert>

          <Divider />

          <Card>
            <CardHeader>
              <CardTitle>Sample Card</CardTitle>
            </CardHeader>
            <CardContent>
              This card is a real Tesseract component — no Ant Design here.
            </CardContent>
          </Card>
        </div>
      </TooltipProvider>
    </TesseractThemeProvider>
  );
};

export default TesseractDemo;
