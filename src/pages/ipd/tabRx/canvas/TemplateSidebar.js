import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Drawer, Radio, Dropdown } from 'antd';
import { MoreOutlined, FileTextOutlined } from '@ant-design/icons';
import { Button, ConfirmDialog, TesseractThemeProvider, Tooltip, TPIcon, TPLibraryIcon } from '@dhspl-tatvacare/tesseract-ui';
import '@dhspl-tatvacare/tesseract-ui/styles.css';

import TemplatePreviewModal from '../../../smartSync/components/TemplatePreviewModal';
import { getTemplates } from './services/templateService';
import { TAB_RX_FORMS } from '../constants';
import { addTemplateToForm, isTemplateInForm } from './templateForms';

import { deleteCustomSyncPadTemplate } from '../../../smartSync/services/uploadService';
import EditTemplateModal from '../../../smartSync/components/EditTemplateModal';
import toast from '../components/tabRxToast';
import '../components/useTabRxConfirm.scss';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import axios from 'axios';
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from '../../../../utils/constants';

import { generateStandardTemplateBackground } from './utils/standardTemplateHelper';
import './TemplateSidebar.scss';
import { ASSETS } from "./tabRxAssets";

// Width of the template drawer; the canvas leaves this much room on the right.
export const TEMPLATE_DRAWER_WIDTH = 380;
const {
  eyePreview,
  documentDownload: download,
  documentEdit: edit,
  trash,
  notesMultiple,
} = ASSETS.images;

const TemplateSidebar = ({
  visible,
  onClose,
  selectedTemplateId,
  onTemplateSelect,
  lockSelection = false,
  lockedTemplateId = null,
  // Temporary (prototype): add a template for this form from here; in the product
  // the hospital admin adds templates.
  onAddNew = null,
  templates = [],
  onTemplatesUpdate,
  profile,
  // IPD: parent-driven load state, so a failed load shows Retry instead of "no templates".
  templatesLoading = false,
  templatesError = false,
  onRetryTemplates = null,
  // IPD: tells the canvas the letterhead in use was deleted (keeps written pages intact).
  onTemplateDeleted = null,
  hasCanvasContent = false,
}) => {
  const [loading, setLoading] = useState(true);
  const [downloadingTemplateId, setDownloadingTemplateId] = useState(null);
  const [deleteTemplateId, setDeleteTemplateId] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editTemplate, setEditTemplate] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  // Each form has its own templates (Admission Assessment, Progress Notes, ...).
  const { state: routeState } = useLocation();
  const formKey = routeState?.formKey || 'progress';
  const formTitle = TAB_RX_FORMS[formKey]?.title || 'Form';
  // The template in use always belongs to this form, so it never disappears.
  useEffect(() => {
    if (selectedTemplateId && visible) addTemplateToForm(selectedTemplateId, formKey);
  }, [selectedTemplateId, formKey, visible]);

  useEffect(() => {
    // Parent-driven mode: when parent manages templates state, avoid local refetch loops.
    if (onTemplatesUpdate) {
      setLoading(false);
      return;
    }
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const result = await getTemplates({ formKey });
      if (result.success) {
        const loadedTemplates = result.data || [];
        if (onTemplatesUpdate) {
          onTemplatesUpdate(loadedTemplates);
        }
      } else {
        toast.error(
          formKey === "progress" ||
            formKey === "consultantNotes" ||
            formKey === "otNotes" ||
            formKey === "assessment" ||
            formKey === "crossReferral"
            ? "Presco templates could not be loaded"
            : "Letterheads could not be loaded"
        );
      }
    } catch (error) {
      console.error('Error loading templates:', error);
      toast.error(
        formKey === "progress" ||
          formKey === "consultantNotes" ||
          formKey === "otNotes" ||
          formKey === "assessment" ||
          formKey === "crossReferral"
          ? "Presco templates could not be loaded"
          : "Letterheads could not be loaded"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTemplateSelect = (templateId) => {
    if (lockSelection && lockedTemplateId && templateId !== lockedTemplateId) {
      return;
    }
    if (onTemplateSelect) {
      onTemplateSelect(templateId);
    }
  };

  const handleBlankCanvas = () => {
    if (lockSelection && lockedTemplateId) return;
    handleTemplateSelect('blank');
  };

  const getTemplateThumbnail = (template) => {
    // Get the first page image URL if available
    if (template.uploaded_files && template.uploaded_files.length > 0) {
      const firstFile = template.uploaded_files[0];
      return firstFile.file_url || firstFile.url || null;
    }
    return null;
  };

  // Handle template download
  const handleDownloadTemplate = async (templateId) => {
    setDownloadingTemplateId(templateId);

    try {
      const template = templates.find(t => t.id === templateId);
      if (!template) {
        toast.error('Letterhead not found');
        return;
      }

      if (!template.uploaded_files || template.uploaded_files.length === 0) {
        toast.error('This letterhead has no pages to download');
        return;
      }

      const fileName = `${template.title.replace(/[^a-z0-9]/gi, '_')}_template.pdf`;

      try {
        const pdfBlob = await convertImagesToPDF(template.uploaded_files, template.title);
        saveAs(pdfBlob, fileName);
        toast.success(`Downloaded PDF: ${fileName}`, 3);

      } catch (conversionError) {
        toast.error('Could not create a PDF. Downloading the pages as images instead.', 6);

        try {
          const totalFiles = template.uploaded_files.length;
          toast.info(`Downloading ${totalFiles} image(s) individually...`, 2);

          let successCount = 0;
          let failureCount = 0;

          for (let i = 0; i < totalFiles; i++) {
            const file = template.uploaded_files[i];
            const imageFileName = `${template.title.replace(/[^a-z0-9]/gi, '_')}_page_${i + 1}.jpg`;

            try {
              await downloadSingleFile(file.file_url, imageFileName);
              successCount++;

              if (i < totalFiles - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
              }
            } catch (error) {
              failureCount++;
            }
          }

          if (successCount === totalFiles) {
            toast.success(`All ${totalFiles} images downloaded successfully`, 3);
          } else if (successCount > 0) {
            toast.warning(`Downloaded ${successCount}/${totalFiles} images. ${failureCount} failed`, 4);
          } else {
            toast.error('Failed to download images. Please try again', 4);
          }
        } catch (fallbackError) {
          toast.error('Failed to download template images. Please try again', 4);
        }
      }

    } catch (error) {
      toast.error('Could not download the letterhead. Please try again');
    } finally {
      setDownloadingTemplateId(null);
    }
  };

  // Convert images to PDF
  const convertImagesToPDF = async (files, templateTitle) => {
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const imageWidth = pageWidth - (margin * 2);
      const imageHeight = pageHeight - (margin * 2);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        try {
          const response = await axios({
            url: file.file_url,
            method: 'GET',
            responseType: 'blob'
          });

          const blob = response.data;
          const reader = new FileReader();

          const imageData = await new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const img = new Image();
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = imageData;
          });

          const imgAspectRatio = img.width / img.height;
          let finalWidth = imageWidth;
          let finalHeight = imageWidth / imgAspectRatio;

          if (finalHeight > imageHeight) {
            finalHeight = imageHeight;
            finalWidth = imageHeight * imgAspectRatio;
          }

          const xOffset = (pageWidth - finalWidth) / 2;
          const yOffset = margin + (imageHeight - finalHeight) / 2;

          if (i > 0) {
            pdf.addPage();
          }

          pdf.addImage(imageData, 'JPEG', xOffset, yOffset, finalWidth, finalHeight);
        } catch (error) {
          console.error(`Error processing image ${i + 1}:`, error);
          throw new Error(`Failed to process image ${i + 1}: ${error.message}`);
        }
      }

      return pdf.output('blob');
    } catch (error) {
      console.error('PDF conversion error:', error);
      throw error;
    }
  };

  // Download single file
  const downloadSingleFile = async (fileUrl, fileName) => {
    try {
      const payload = {
        url: fileUrl,
        method: "GET",
        responseType: "blob",
      };

      const token = localStorage.getItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
      if (token) {
        payload.headers = {
          Authorization: `Bearer ${token.replace(/['"]+/g, "")}`,
        };
      }

      const response = await axios(payload);
      const blob = response.data;
      saveAs(blob, fileName);
    } catch (error) {
      console.error('Download error:', error);
      throw error;
    }
  };

  // Handle template edit
  const handleEditTemplate = (templateId) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      setEditTemplate(template);
      setShowEditModal(true);
    } else {
      toast.error('Letterhead not found');
    }
  };

  // Handle edit save
  const handleEditSave = async () => {
    setShowEditModal(false);
    setEditTemplate(null);
    // Refresh templates after edit
    await loadTemplates();
  };

  // Handle template delete
  const handleDeleteTemplate = async () => {
    if (!deleteTemplateId) return;

    setIsDeleting(true);
    const isLastTemplate = templates && templates.length === 1;

    try {
      const result = await deleteCustomSyncPadTemplate(deleteTemplateId);
      if (result.success) {
        toast.success('Letterhead deleted');

        // IPD: if the deleted letterhead is in use, let the canvas handle it before the
        // list refresh drops it: written pages keep their letterhead image, empty ones go
        // blank. No second "change letterhead" confirm is chained here.
        if (selectedTemplateId === deleteTemplateId) {
          if (onTemplateDeleted) onTemplateDeleted(deleteTemplateId);
          else if (onTemplateSelect) onTemplateSelect('blank');
        }

        // Refresh templates
        await loadTemplates();

        if (isLastTemplate) {
          // If it was the last template, close drawer
          onClose();
        }
      } else {
        toast.error('Could not delete the letterhead. Please try again.');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Could not delete the letterhead. Please try again.');
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
      setDeleteTemplateId(null);
    }
  };

  // Toggle delete modal
  const toggleDeleteModal = (templateId) => {
    if (templateId) {
      setDeleteTemplateId(templateId);
      setShowDeleteModal(true);
    } else {
      setDeleteTemplateId(null);
      setShowDeleteModal(false);
    }
  };

  // ── Preview handlers ──────────────────────────────────────────────────────
  const handleTemplatePreview = (template) => {
    setPreviewTemplate(template);
    setShowPreview(true);
  };

  const handleClosePreview = () => {
    setShowPreview(false);
    setPreviewTemplate(null);
  };

  const handlePreviewTemplateDelete = async (deletedId) => {
    handleClosePreview();
    // IPD: deleting the letterhead in use from the preview is handled like the menu
    // delete, so written pages keep the letterhead image they were written on.
    if (deletedId && deletedId === selectedTemplateId) {
      if (onTemplateDeleted) onTemplateDeleted(deletedId);
      else if (onTemplateSelect) onTemplateSelect('blank');
    }
    await loadTemplates();
  };
  // ─────────────────────────────────────────────────────────────────────────

  const getTemplateMenuItems = (template) => {
    const isDownloading = downloadingTemplateId === template.id;

    return [
      {
        key: 'preview',
        label: (
          <div>
            <img src={eyePreview} alt="preview" className="me-2" />
            Preview
          </div>
        ),
        onClick: (e) => {
          e.domEvent?.stopPropagation();
          handleTemplatePreview(template);
        }
      },
      {
        key: 'download',
        label: (
          <div style={{ opacity: isDownloading ? 0.5 : 1, pointerEvents: isDownloading ? 'none' : 'auto' }}>
            <img src={download} alt="download" className="me-2" />
            {isDownloading ? 'Downloading...' : 'Download'}
          </div>
        ),
        disabled: isDownloading,
        onClick: (e) => {
          e.domEvent?.stopPropagation();
          handleDownloadTemplate(template.id);
        }
      },
      {
        key: 'edit',
        label: (
          <div>
            <img src={edit} alt="edit" className="me-2" />
            Edit
          </div>
        ),
        onClick: (e) => {
          e.domEvent?.stopPropagation();
          handleEditTemplate(template.id);
        }
      },
      {
        key: 'delete',
        label: (
          <div>
            <img src={trash} alt="delete" className="me-2" />
            Delete
          </div>
        ),
        danger: true,
        onClick: (e) => {
          e.domEvent?.stopPropagation();
          toggleDeleteModal(template.id);
        }
      }
    ];
  };

  // Presco templates are already scoped by formKey from the API — show all of them.
  // Letterheads still use the local per-form tag map.
  const formTemplates = (templates || []).filter(
    (t) => t?.source === "presco" || isTemplateInForm(t.id, formKey)
  );

  const renderTemplate = (template, inForm) => {
              const thumbnail = getTemplateThumbnail(template);
              const isSelected = selectedTemplateId === template.id;
              const isPresco = template?.source === "presco";

              return (
                <div
                  key={template.id}
                  className={`template-option ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleTemplateSelect(template.id)}
                  style={
                    lockSelection && lockedTemplateId !== template.id
                      ? { opacity: 0.5, pointerEvents: 'none' }
                      : undefined
                  }
                >
                  <Radio checked={isSelected} />
                  <div className="template-thumbnail">
                    {thumbnail ? (
                      <img src={thumbnail} alt={template.title} />
                    ) : (
                      <div className="template-placeholder">
                        <FileTextOutlined />
                      </div>
                    )}
                  </div>
                  <div className="tab-rx-template-info">
                    <div className="template-name">{template.title || 'Untitled Template'}</div>
                    <div className="template-meta">
                      {isPresco
                        ? template.uploaded_files?.length
                          ? `${template.uploaded_files.length} page form`
                          : "Form PDF, select to load pages"
                        : `${template.uploaded_files?.length || 1} Page Letterhead`}
                    </div>
                  </div>
                  {!lockSelection && !isPresco && (
                    <Dropdown
                      menu={{ items: getTemplateMenuItems(template) }}
                      trigger={['click']}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="template-menu-btn"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreOutlined />
                      </button>
                    </Dropdown>
                  )}
                </div>
              );
  };

  const isDeletingInUse = !!deleteTemplateId && deleteTemplateId === selectedTemplateId;

  return (
    <Drawer
      title={null}
      placement="right"
      closable={false}
      onClose={onClose}
      open={visible}
      width={TEMPLATE_DRAWER_WIDTH}
      className="tab-rx-template-drawer"
      mask={false}
      maskClosable={false}
      getContainer={false}
    >
      <div className="tab-rx-template-sidebar">
        <div className="template-sidebar-header">
          <div className='d-flex flex-column justify-content-between align-items-center w-100'>
            <div className="template-sidebar-title">
              <div className="header-left">
                <img src={notesMultiple} alt="Notes" />
                <h3 className="header-title">{formTitle} templates</h3>
                {/* Letterheads are added by the hospital admin (each one gets a digital
                    form through Form Studio), so doctors cannot upload one here. */}
                <TesseractThemeProvider colorScheme="light">
                  <Tooltip
                    side="bottom"
                    content={`Need another ${formTitle.toLowerCase()} template? Ask your hospital admin. Each template comes with its digital form, so what you write can be digitized.`}
                  >
                    <Button variant="ghost" theme="neutral" size="sm" aria-label="About templates" icon={<TPIcon name="essential:info-circle" size={18} />} />
                  </Tooltip>
                </TesseractThemeProvider>
              </div>
              <button type="button" className="header-close" aria-label="Close" title="Close" onClick={onClose}>
                <TPIcon name="close-square" variant="bold" size={24} />
              </button>
            </div>

              {onAddNew && (
                <div className="template-sidebar-add">
                // Prototype only: upload a template for this form (size detection,
                // crop and orientation happen in the upload step).
                <button
                  type="button"
                  className="add-new-letterhead-btn"
                  onClick={onAddNew}
                  disabled={lockSelection}
                  style={lockSelection ? { opacity: 0.5, pointerEvents: "none", height: "42px", marginBottom: 12 } : { height: "42px", marginBottom: 12 }}
                >
                  <TPLibraryIcon name="essential:add" variant="linear" size={18} className="add-icon" />
                  <span className="add-text">Add {formTitle} Template</span>
                </button>
                </div>
              )}
          </div>
        </div>

        <div className="template-sidebar-content">
          {/* Blank Canvas Option */}
          <div
            className={`template-option ${selectedTemplateId === "blank" ? "selected" : ""}`}
            onClick={handleBlankCanvas}
            style={lockSelection && lockedTemplateId ? { opacity: 0.5, pointerEvents: 'none' } : undefined}
          >
            <Radio checked={selectedTemplateId === 'blank'} />
            <div className="template-thumbnail blank-thumbnail">
              {/* <div className="blank-canvas-icon">
              <FileTextOutlined />
            </div> */}
            </div>
            <div className="tab-rx-template-info">
              <div className="template-name">Blank Canvas</div>
              <div className="template-meta">1 Page Letterhead</div>
            </div>
          </div>

          {/* Standard Template Option */}
          <div
            className={`template-option ${selectedTemplateId === 'standard' ? 'selected' : ''}`}
            onClick={() => handleTemplateSelect('standard')}
            style={
              lockSelection && lockedTemplateId !== 'standard'
                ? { opacity: 0.5, pointerEvents: 'none' }
                : undefined
            }
          >
            <Radio checked={selectedTemplateId === 'standard'} />
            <div className="template-thumbnail">
              <img src={generateStandardTemplateBackground(profile)} alt="Standard Template" />
            </div>
            <div className="tab-rx-template-info">
              <div className="template-name">Standard Template</div>
              <div className="template-meta">1 Page Letterhead</div>
            </div>
          </div>

          {/* Templates List */}
          {loading || templatesLoading ? (
            <div className="templates-loading">Loading templates...</div>
          ) : templatesError ? (
            <div className="templates-empty" role="alert">
              <div>Templates could not be loaded.</div>
              {onRetryTemplates && (
                <button type="button" className="templates-retry-btn" onClick={onRetryTemplates}>
                  Retry
                </button>
              )}
            </div>
          ) : (
            <>
              {formTemplates.length > 0 ? (
                formTemplates.map((template) => renderTemplate(template, true))
              ) : (
                <div className="templates-empty">No {formTitle.toLowerCase()} templates yet.</div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation: Tesseract ConfirmDialog (IPD) */}
      <TesseractThemeProvider colorScheme="light">
        <ConfirmDialog
          open={!!showDeleteModal}
          onOpenChange={(open) => {
            if (!open && !isDeleting) toggleDeleteModal(null);
          }}
          size="md"
          className="tabrx-confirm"
          calloutLines={5}
          title="Delete this letterhead?"
          callout={
            isDeletingInUse && hasCanvasContent
              ? "This letterhead will be removed from all your handwritten notes and prescriptions, including OPD. Notes already written on it are not affected. The pages you are writing now keep it."
              : "This letterhead will be removed from all your handwritten notes and prescriptions, including OPD. Notes already written on it are not affected."
          }
          calloutTone="error"
          calloutCustomIcon={<TPLibraryIcon name="essential:danger" variant="bulk" size={24} />}
          primaryLabel="Cancel"
          onPrimary={() => toggleDeleteModal(null)}
          primaryDisabled={isDeleting}
          secondaryLabel={isDeleting ? "Deleting..." : "Delete letterhead"}
          secondaryVariant="outline"
          secondaryTheme="error"
          secondaryDisabled={isDeleting}
          onSecondary={handleDeleteTemplate}
        />
      </TesseractThemeProvider>

      {/* Edit Template Modal */}
      {showEditModal && editTemplate && (
        <EditTemplateModal
          visible={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditTemplate(null);
          }}
          template={editTemplate}
          onSave={handleEditSave}
        />
      )}

      {/* Template Preview Drawer */}
      {showPreview && previewTemplate && (
        <Drawer
          closeIcon={false}
          placement="right"
          bodyStyle={{ backgroundColor: "#222222" }}
          onClose={handleClosePreview}
          open={showPreview}
          width="100%"
          height="100%"
          push={false}
        >
          <TemplatePreviewModal
            template={previewTemplate}
            onClose={handleClosePreview}
            onEdit={(templateId) => {
              handleClosePreview();
              handleEditTemplate(templateId);
            }}
            onDelete={handlePreviewTemplateDelete}
            onDownload={handleDownloadTemplate}
          />
        </Drawer>
      )}
    </Drawer>
  );
};

export default TemplateSidebar;
