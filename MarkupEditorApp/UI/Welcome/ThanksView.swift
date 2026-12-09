//
//  ThanksView.swift
//  MarkupEditorApp
//
//  Created by Steven Harris on 10/19/26.
//

import SwiftUI
import MarkupEditorAppLib

struct ThanksView: View {
    
    let variant: BuildVariant

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Image("AppLogo")
                .resizable().scaledToFit().frame(width: 60, height: 60)
                .frame(maxWidth: .infinity)
            Text("Thanks for installing MarkupEditor v\(BuildVariant.version). ")
                .frame(maxWidth: .infinity, alignment: .leading)
            Group {
            switch variant {
            case .release:
                Text(
                    "MarkupEditor is free. A subscription at https://markupeditor.app supports its development and lets the app install new versions for you, either manually or automatically."
                )
            case .beta:
                Text(
                    "This is a Beta release. Please monitor https://github.com/stevengharris/MarkupEditorApp/releases for additional Beta releases. Subscribe at https://markupeditor.app for production release updates."
                )
            case .development:
                Text(
                    "This is a Development version built from source. To support MarkupEditor development, subscribe at https://markupeditor.app."
                )
            }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    
}

#Preview("Release") {
    ThanksView(variant: .release)
}

#Preview("Beta") {
    ThanksView(variant: .beta)
}

#Preview("Development") {
    ThanksView(variant: .development)
}
