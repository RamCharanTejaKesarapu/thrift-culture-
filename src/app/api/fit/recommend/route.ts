import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { recommendProductSize } from "@/lib/size-fit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const heightCm = Number(body.heightCm);
    const weightKg = Number(body.weightKg);
    const chestInches = body.chestInches ? Number(body.chestInches) : undefined;
    const waistInches = body.waistInches ? Number(body.waistInches) : undefined;
    const fitPreference = (body.fitPreference || "REGULAR") as
      | "SLIM"
      | "REGULAR"
      | "RELAXED";

    if (!heightCm || !weightKg || heightCm < 80 || weightKg < 15) {
      return apiError("Please provide valid height (cm) and weight (kg)", 400);
    }

    let gender = String(body.gender || "UNISEX");
    let availableSizes: string[] = Array.isArray(body.availableSizes)
      ? body.availableSizes
      : ["XS", "S", "M", "L", "XL"];

    if (body.productId) {
      const product = await prisma.product.findUnique({
        where: { id: String(body.productId) },
        include: {
          variants: { include: { size: true } },
        },
      });
      if (product) {
        gender = product.gender;
        availableSizes = Array.from(
          new Set(product.variants.map((v) => v.size.code))
        );
      }
    }

    const rec = recommendProductSize({
      heightCm,
      weightKg,
      chestInches,
      waistInches,
      fitPreference,
      gender,
      availableSizes,
    });

    // Save fit profile ONLY when user is logged in AND gave explicit consent
    const user = await getCurrentUser();
    if (user && body.saveProfile && body.consentGiven === true) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          fitProfileJson: JSON.stringify({
            heightCm,
            weightKg,
            chestInches,
            waistInches,
            fitPreference,
          }),
          fitConsentAt: new Date(),
        },
      });
    }

    return NextResponse.json(rec);
  } catch (err) {
    return handleApiError(err);
  }
}
