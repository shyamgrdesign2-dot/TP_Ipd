import React from "react";
import { View, StyleSheet } from "@react-pdf/renderer";
import Html from "react-pdf-html";
import { getIndianLanguageFont } from "../../../../utils/utils";

const PX_TO_PT = 0.75;

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
});

const transformInputToLabel = (html = "") => {
  let transformedHtml = html.replace(
    /<input type='date' id='(.*?)' value='(.*?)'>/g,
    "<label id='$1'>$2</label>"
  );
  transformedHtml = transformedHtml.replace(
    /<input type='search' id='(.*?)' value='(.*?)'>/g,
    "<label id='$1'>$2</label>"
  );
  return transformedHtml;
};

const convertInputToLabel = (htmlContent, contentFontFamily) => {
  if (!htmlContent) return "";

  let transformedData = transformInputToLabel(htmlContent);

  transformedData = transformedData.replace(
    /font-family:\s*['"]?[^;'"]+['"]?/gi,
    `font-family: ${contentFontFamily}`
  );

  transformedData = transformedData.replace(
    /<style[^>]*>[\s\S]*?<\/style>/gi,
    ""
  );

  return transformedData;
};

/**
 * Renders medical certificate title + HTML body for PDFGenerator.
 * @param {Object} data - Certificate payload ({ title, content })
 * @param {number} fontSize - Optional pageFormat fontSize
 * @returns {Array} content sections
 */
export const renderMedicalCertificate = (data, fontSize = 8) => {
  const heading = data?.title || "";
  const content = data?.content || "";
  const contentFontFamily = getIndianLanguageFont(
    `${heading} ${content}`,
    "Roboto"
  );
  const bodyFontSize = PX_TO_PT * Math.max(Number(fontSize) || 8, 10);

  return [
    <View key="medical-certificate-content" style={styles.container}>
      <Html style={{ fontSize: bodyFontSize, fontFamily: contentFontFamily }}>
        {`<html>
          <body>
            <style>
              * {
                font-family: ${contentFontFamily} !important;
              }
              body {
                font-family: ${contentFontFamily} !important;
              }
              p, div, span, label, strong, em, h1, h2, h3, h4, h5, h6 {
                font-family: ${contentFontFamily} !important;
              }
              label {
                font-weight: 500;
              }
              strong {
                font-weight: 700;
              }
              strong label {
                font-weight: 700;
              }
              em {
                font-style: italic;
              }
              p {
                line-height: 1.4;
              }
              .certificate-heading {
                font-size: ${PX_TO_PT * 20}px;
                font-weight: 500;
                text-align: center;
                padding: 8px 0px 8px 0px;
                border-radius: 7px;
                background: #EDDFF7;
                margin: 16px 0 8px;
              }
            </style>
            ${
              heading
                ? `<div class="certificate-heading">${heading}</div>`
                : ""
            }
            ${convertInputToLabel(content, contentFontFamily)}
          </body>
        </html>`}
      </Html>
    </View>,
  ];
};

export default renderMedicalCertificate;
