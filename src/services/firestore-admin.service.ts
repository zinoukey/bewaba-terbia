import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { normalizeAdSenseConfig } from '../lib/adsense';
import { computeAvailability } from '../lib/pricing';
import {
  SEED_ARTICLES,
  SEED_CATEGORIES,
  SEED_COURSES,
  SEED_DIGITAL_ASSETS,
  SEED_EXAMS,
  SEED_EXAM_DOCUMENTS,
  SEED_LESSONS,
  SEED_PRODUCTS,
  SEED_PROMOTIONS,
  SEED_QUESTIONS,
  SEED_QUESTION_KEYS,
  SEED_SITE_SETTINGS,
} from '../data/seed-catalog';
import type {
  AdminUser,
  Article,
  Category,
  Course,
  DigitalAsset,
  Exam,
  ExamDocument,
  Lesson,
  Order,
  Product,
  ProductFormat,
  Promotion,
  Question,
  QuestionKey,
  SiteSettings,
} from '../types/domain';

export async function adminFetchCollection<T>(collectionName: string): Promise<Array<T & { id: string }>> {
  try {
    const snap = await getDocs(collection(db, collectionName));
    return snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function adminUpsertCategory(cat: Category): Promise<void> {
  const path = `categories/${cat.id}`;
  try {
    const payload: Record<string, unknown> = {
      name: cat.name.trim(),
      slug: cat.slug.trim(),
      description: cat.description ?? '',
      displayOrder: Number(cat.displayOrder),
      isActive: Boolean(cat.isActive),
    };
    if (cat.parentId) payload.parentId = cat.parentId;
    await setDoc(doc(db, 'categories', cat.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminEnsureDefaultCategories(existingIds: string[] = []): Promise<Category[]> {
  const existingSet = new Set(existingIds);
  const missing = SEED_CATEGORIES.filter((c) => !existingSet.has(c.id));
  if (missing.length > 0) {
    try {
      const batch = writeBatch(db);
      for (const cat of missing) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          displayOrder: cat.displayOrder,
          isActive: cat.isActive,
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    }
  }
  return adminFetchCollection<Category>('categories');
}

export async function adminDeleteDoc(collectionName: string, id: string): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminSaveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  existingCreatedAt?: unknown,
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const payload: Record<string, unknown> = {
      title: product.title.trim(),
      slug: product.slug.trim(),
      description: product.description ?? '',
      shortDescription: product.shortDescription ?? '',
      coverImage: product.coverImage ?? '',
      gallery: Array.isArray(product.gallery) ? product.gallery.slice(0, 10) : [],
      categoryId: product.categoryId,
      targetRole: product.targetRole ?? '',
      examType: product.examType ?? '',
      format: product.format,
      price: Number(product.price),
      stockQuantity: Number(product.stockQuantity),
      availability: product.availability,
      edition: product.edition ?? '',
      pageCount: Number(product.pageCount ?? 0),
      isPublished: Boolean(product.isPublished),
      isFeatured: Boolean(product.isFeatured),
      salesCount: Number(product.salesCount ?? 0),
      updatedAt: serverTimestamp(),
      createdAt: isNew ? serverTimestamp() : existingCreatedAt ?? serverTimestamp(),
    };
    if (product.digitalAssetId) payload.digitalAssetId = product.digitalAssetId;
    await setDoc(doc(db, 'products', product.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSaveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'siteSettings/main';
  try {
    await setDoc(doc(db, 'siteSettings', 'main'), {
      brandNameAr: settings.brandNameAr,
      brandNameFr: settings.brandNameFr,
      tagline: settings.tagline,
      currency: settings.currency,
      contactEmail: settings.contactEmail,
      contactPhone: settings.contactPhone,
      contactAddress: settings.contactAddress,
      deliveryConfig: settings.deliveryConfig,
      seoDefaults: settings.seoDefaults,
      socialLinks: settings.socialLinks,
      legalPages: settings.legalPages,
      adsenseConfig: normalizeAdSenseConfig(settings.adsenseConfig),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSaveQuestionWithKey(
  question: Question,
  key: QuestionKey,
  idToken: string,
): Promise<void> {
  try {
    const qPayload: Record<string, unknown> = {
      targetRole: question.targetRole,
      subject: question.subject,
      questionText: question.questionText,
      questionType: 'mcq',
      options: question.options,
      difficulty: question.difficulty,
      isPublished: Boolean(question.isPublished),
    };
    if (question.categoryId) qPayload.categoryId = question.categoryId;
    if (question.sourceReference) qPayload.sourceReference = question.sourceReference;

    await setDoc(doc(db, 'questions', question.id), qPayload);
    await setDoc(doc(db, 'questionKeys', question.id), {
      questionId: question.id,
      correctAnswerIndex: Number(key.correctAnswerIndex),
      explanation: key.explanation ?? '',
    });

    await fetch('/api/admin/question-keys', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        questionId: question.id,
        correctAnswerIndex: Number(key.correctAnswerIndex),
        explanation: key.explanation ?? '',
      }),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `questions/${question.id}`);
  }
}

export async function adminSaveExam(exam: Exam): Promise<void> {
  try {
    await setDoc(doc(db, 'exams', exam.id), {
      title: exam.title,
      slug: exam.slug,
      description: exam.description,
      targetRole: exam.targetRole,
      subject: exam.subject,
      durationMinutes: Number(exam.durationMinutes),
      questionIds: exam.questionIds,
      isPublished: Boolean(exam.isPublished),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `exams/${exam.id}`);
  }
}

export async function adminSaveCourse(course: Course): Promise<void> {
  try {
    await setDoc(doc(db, 'courses', course.id), {
      title: course.title,
      slug: course.slug,
      description: course.description,
      coverImage: course.coverImage,
      targetRole: course.targetRole,
      price: Number(course.price),
      publicationStatus: course.publicationStatus,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `courses/${course.id}`);
  }
}

export async function adminSaveLesson(lesson: Lesson): Promise<void> {
  try {
    await setDoc(doc(db, 'lessons', lesson.id), {
      courseId: lesson.courseId,
      title: lesson.title,
      content: lesson.content,
      resourceIds: lesson.resourceIds ?? [],
      displayOrder: Number(lesson.displayOrder),
      isPublished: Boolean(lesson.isPublished),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `lessons/${lesson.id}`);
  }
}

export async function adminSaveArticle(article: Article): Promise<void> {
  try {
    await setDoc(doc(db, 'articles', article.id), {
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      content: article.content,
      coverImage: article.coverImage,
      category: article.category,
      sourceReference: article.sourceReference ?? '',
      publicationStatus: article.publicationStatus,
      publishedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `articles/${article.id}`);
  }
}

export async function adminSavePromotion(promo: Promotion): Promise<void> {
  try {
    await setDoc(doc(db, 'promotions', promo.id), {
      title: promo.title,
      productIds: promo.productIds ?? [],
      discountType: promo.discountType,
      discountValue: Number(promo.discountValue),
      active: Boolean(promo.active),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `promotions/${promo.id}`);
  }
}

export async function adminSaveDigitalAsset(asset: DigitalAsset, isNew: boolean, existingCreatedAt?: unknown): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      title: asset.title,
      description: asset.description ?? '',
      targetRole: asset.targetRole ?? '',
      subject: asset.subject ?? '',
      fileType: asset.fileType ?? 'PDF',
      storagePath: asset.storagePath ?? '',
      accessPolicy: asset.accessPolicy,
      active: Boolean(asset.active),
      downloadCount: Number(asset.downloadCount ?? 0),
      createdAt: isNew ? serverTimestamp() : existingCreatedAt ?? serverTimestamp(),
    };
    if (asset.productId) payload.productId = asset.productId;
    await setDoc(doc(db, 'digitalAssets', asset.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `digitalAssets/${asset.id}`);
  }
}

export async function adminSaveExamDocument(
  examDoc: ExamDocument,
  isNew: boolean,
  existingCreatedAt?: unknown,
): Promise<void> {
  const path = `examDocuments/${examDoc.id}`;
  try {
    const payload: Record<string, unknown> = {
      title: examDoc.title.trim(),
      slug: examDoc.slug.trim(),
      description: examDoc.description ?? '',
      educationLevel: examDoc.educationLevel,
      gradeLabel: examDoc.gradeLabel.trim(),
      subject: examDoc.subject.trim(),
      academicYear: examDoc.academicYear.trim(),
      term: examDoc.term,
      examType: examDoc.examType,
      publishedDate: examDoc.publishedDate,
      isPublished: Boolean(examDoc.isPublished),
      downloadCount: Number(examDoc.downloadCount ?? 0),
      attachments: examDoc.attachments.slice(0, 12),
      createdAt: isNew ? serverTimestamp() : existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof examDoc.durationMinutes === 'number' && examDoc.durationMinutes > 0) {
      payload.durationMinutes = Number(examDoc.durationMinutes);
    }
    await setDoc(doc(db, 'examDocuments', examDoc.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSaveAdminUser(
  adminUser: Omit<AdminUser, 'createdAt'>,
  isNew: boolean,
  existingCreatedAt?: unknown,
): Promise<void> {
  const uid = adminUser.uid.trim();
  const path = `adminUsers/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      email: adminUser.email.trim().toLowerCase(),
      role: adminUser.role,
      permissions: adminUser.permissions ?? [],
      isActive: Boolean(adminUser.isActive),
      createdAt: isNew ? serverTimestamp() : existingCreatedAt ?? serverTimestamp(),
    };
    await setDoc(doc(db, 'adminUsers', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSyncOrderToFirestore(order: Order): Promise<void> {
  const path = `orders/${order.orderReference}`;
  const orderRef = doc(db, 'orders', order.orderReference);
  try {
    const existingSnap = await getDoc(orderRef);
    if (existingSnap.exists()) {
      await updateDoc(orderRef, {
        items: order.items,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        discountAmount: order.discountAmount ?? 0,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        statusHistory: order.statusHistory ?? [],
        customerNotes: order.customerNotes ?? '',
        internalNotes: order.internalNotes ?? '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(orderRef, {
        orderReference: order.orderReference,
        customerName: order.customerName,
        phoneNumber: order.phoneNumber,
        wilaya: order.wilaya,
        wilayaCode: order.wilayaCode,
        commune: order.commune,
        deliveryAddress: order.deliveryAddress,
        items: order.items,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        discountAmount: order.discountAmount ?? 0,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        statusHistory: order.statusHistory ?? [],
        customerNotes: order.customerNotes ?? '',
        internalNotes: order.internalNotes ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingSnapOrWrite(err), path);
  }
}

function existingSnapOrWrite(_err: unknown): OperationType {
  return OperationType.WRITE;
}

export async function adminUpdateProductStock(
  productId: string,
  newStock: number,
  format: ProductFormat = 'physical',
): Promise<void> {
  try {
    const safeStock = Math.max(0, newStock);
    await updateDoc(doc(db, 'products', productId), {
      stockQuantity: safeStock,
      availability: computeAvailability({ format, stockQuantity: safeStock }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function initializeSeedCatalogInFirestore(): Promise<void> {
  try {
    const batch = writeBatch(db);

    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        displayOrder: cat.displayOrder,
        isActive: cat.isActive,
      });
    }

    batch.set(doc(db, 'siteSettings', 'main'), {
      brandNameAr: SEED_SITE_SETTINGS.brandNameAr,
      brandNameFr: SEED_SITE_SETTINGS.brandNameFr,
      tagline: SEED_SITE_SETTINGS.tagline,
      currency: SEED_SITE_SETTINGS.currency,
      contactEmail: SEED_SITE_SETTINGS.contactEmail,
      contactPhone: SEED_SITE_SETTINGS.contactPhone,
      contactAddress: SEED_SITE_SETTINGS.contactAddress,
      deliveryConfig: SEED_SITE_SETTINGS.deliveryConfig,
      seoDefaults: SEED_SITE_SETTINGS.seoDefaults,
      socialLinks: SEED_SITE_SETTINGS.socialLinks,
      legalPages: SEED_SITE_SETTINGS.legalPages,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const batch2 = writeBatch(db);
    for (const p of SEED_PRODUCTS) {
      const payload: Record<string, unknown> = {
        title: p.title,
        slug: p.slug,
        description: p.description,
        shortDescription: p.shortDescription,
        coverImage: p.coverImage,
        gallery: p.gallery,
        categoryId: p.categoryId,
        targetRole: p.targetRole,
        examType: p.examType,
        format: p.format,
        price: p.price,
        stockQuantity: p.stockQuantity,
        availability: p.availability,
        edition: p.edition,
        pageCount: p.pageCount,
        isPublished: p.isPublished,
        isFeatured: p.isFeatured,
        salesCount: p.salesCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.digitalAssetId) payload.digitalAssetId = p.digitalAssetId;
      batch2.set(doc(db, 'products', p.id), payload);
    }

    for (const asset of SEED_DIGITAL_ASSETS) {
      const payload: Record<string, unknown> = {
        title: asset.title,
        description: asset.description,
        targetRole: asset.targetRole,
        subject: asset.subject,
        fileType: asset.fileType,
        storagePath: asset.storagePath ?? '',
        accessPolicy: asset.accessPolicy,
        active: asset.active,
        downloadCount: asset.downloadCount,
        createdAt: serverTimestamp(),
      };
      if (asset.productId) payload.productId = asset.productId;
      batch2.set(doc(db, 'digitalAssets', asset.id), payload);
    }

    for (const q of SEED_QUESTIONS) {
      batch2.set(doc(db, 'questions', q.id), {
        categoryId: q.categoryId ?? '',
        targetRole: q.targetRole,
        subject: q.subject,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options,
        difficulty: q.difficulty,
        sourceReference: q.sourceReference ?? '',
        isPublished: q.isPublished,
      });
    }

    for (const k of SEED_QUESTION_KEYS) {
      batch2.set(doc(db, 'questionKeys', k.questionId), {
        questionId: k.questionId,
        correctAnswerIndex: k.correctAnswerIndex,
        explanation: k.explanation ?? '',
      });
    }

    for (const e of SEED_EXAMS) {
      batch2.set(doc(db, 'exams', e.id), {
        title: e.title,
        slug: e.slug,
        description: e.description,
        targetRole: e.targetRole,
        subject: e.subject,
        durationMinutes: e.durationMinutes,
        questionIds: e.questionIds,
        isPublished: e.isPublished,
      });
    }

    for (const c of SEED_COURSES) {
      batch2.set(doc(db, 'courses', c.id), {
        title: c.title,
        slug: c.slug,
        description: c.description,
        coverImage: c.coverImage,
        targetRole: c.targetRole,
        price: c.price,
        publicationStatus: c.publicationStatus,
      });
    }

    for (const a of SEED_ARTICLES) {
      batch2.set(doc(db, 'articles', a.id), {
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        content: a.content,
        coverImage: a.coverImage,
        category: a.category,
        sourceReference: a.sourceReference ?? '',
        publicationStatus: a.publicationStatus,
        publishedAt: serverTimestamp(),
      });
    }

    for (const pr of SEED_PROMOTIONS) {
      batch2.set(doc(db, 'promotions', pr.id), {
        title: pr.title,
        productIds: pr.productIds,
        discountType: pr.discountType,
        discountValue: pr.discountValue,
        active: pr.active,
      });
    }

    await batch2.commit();

    const batch3 = writeBatch(db);
    for (const l of SEED_LESSONS) {
      batch3.set(doc(db, 'lessons', l.id), {
        courseId: l.courseId,
        title: l.title,
        content: l.content,
        resourceIds: l.resourceIds,
        displayOrder: l.displayOrder,
        isPublished: l.isPublished,
      });
    }
    for (const ed of SEED_EXAM_DOCUMENTS) {
      const payload: Record<string, unknown> = {
        title: ed.title,
        slug: ed.slug,
        description: ed.description,
        educationLevel: ed.educationLevel,
        gradeLabel: ed.gradeLabel,
        subject: ed.subject,
        academicYear: ed.academicYear,
        term: ed.term,
        examType: ed.examType,
        publishedDate: ed.publishedDate,
        isPublished: ed.isPublished,
        downloadCount: ed.downloadCount,
        attachments: ed.attachments,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (ed.durationMinutes) payload.durationMinutes = ed.durationMinutes;
      batch3.set(doc(db, 'examDocuments', ed.id), payload);
    }
    await batch3.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed/bootstrap');
  }
}

export async function adminSyncSeedBooksToFirestore(): Promise<number> {
  try {
    // Ensure categories exist first (required by firestore.rules product create check)
    const catBatch = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      catBatch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        displayOrder: cat.displayOrder,
        isActive: cat.isActive,
      });
    }
    await catBatch.commit();

    const existingSnap = await getDocs(collection(db, 'products'));
    const existingCreatedAtById = new Map<string, unknown>();
    for (const d of existingSnap.docs) {
      const data = d.data() as { createdAt?: unknown };
      if (data.createdAt !== undefined) {
        existingCreatedAtById.set(d.id, data.createdAt);
      }
    }

    const prodBatch = writeBatch(db);
    for (const p of SEED_PRODUCTS) {
      const existingCreatedAt = existingCreatedAtById.get(p.id);
      const payload: Record<string, unknown> = {
        title: p.title,
        slug: p.slug,
        description: p.description,
        shortDescription: p.shortDescription,
        coverImage: p.coverImage,
        gallery: p.gallery,
        categoryId: p.categoryId,
        targetRole: p.targetRole,
        examType: p.examType,
        format: p.format,
        price: p.price,
        stockQuantity: p.stockQuantity,
        availability: p.availability,
        edition: p.edition,
        pageCount: p.pageCount,
        isPublished: p.isPublished,
        isFeatured: p.isFeatured,
        salesCount: p.salesCount,
        createdAt: existingCreatedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.digitalAssetId) payload.digitalAssetId = p.digitalAssetId;
      prodBatch.set(doc(db, 'products', p.id), payload);
    }
    await prodBatch.commit();
    return SEED_PRODUCTS.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products/sync-seed');
  }
}
