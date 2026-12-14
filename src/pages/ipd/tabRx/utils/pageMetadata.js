/**
 * Build Progress Notes pageMetadata from canvas state (OPD TabRx custom_ss_data shape,
 * camelCase wrapper). Used on Save written / Digitize & Save.
 *
 * @param {object} canvasData - getCanvasData() result
 * @param {{ templateId?: string|null, templateTitle?: string|null }} [opts]
 */
export const buildPageMetadata = (canvasData, opts = {}) => {
  const pages = Array.isArray(canvasData?.pagesMetadata)
    ? canvasData.pagesMetadata
    : [];
  const selectedId =
    opts.templateId !== undefined
      ? opts.templateId
      : canvasData?.selectedTemplateId ?? null;

  let templateTitle = opts.templateTitle;
  if (templateTitle === undefined) {
    if (selectedId === "blank") templateTitle = "Blank";
    else if (selectedId === "standard") templateTitle = "Standard";
    else templateTitle = canvasData?.selectedTemplateTitle || null;
  }

  return {
    templateId: selectedId || null,
    templateTitle: templateTitle || null,
    pages: pages.map((meta, index) => ({
      page_order: index + 1,
      page_type: meta?.type || "blank",
      template_page_index:
        meta?.templateImageIndex !== null && meta?.templateImageIndex !== undefined
          ? meta.templateImageIndex
          : null,
    })),
  };
};
