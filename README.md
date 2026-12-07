# Inside Phew.

An interactive office walkthrough built with Next.js, TypeScript, React Three Fiber, Three.js and Rapier. Run the following from the `office` directory.

```sh
npm ci
npm run dev
```

For the production version, run `npm run build` followed by `npm start` and open http://127.0.0.1:3107. The static site deploys from `out/`. The poster and photo tour operate independently of WebGL. Selecting **Enter the office** or **Guided visit** loads the game.

## Model and controls

The original office photos and walkthrough supplied the entrance and finishes. The additional photos and clips IMG_5521 and IMG_5522 set the arrangement of the front bench, sofa nook, frosted glass and rear desk banks. The landing poster is a cinematic interpretation of the entrance. The photo tour contains all eight source photographs. Selected work presents the branding projects through seven animated displays inspired by the packaging, signage and printed work. Reduced-motion settings keep the artwork still and disable the entrance animation. The models use estimated dimensions in metres. Edit room limits, spawning and route points in `lib/plan.ts`. Furniture, door geometry and corresponding collision volumes live in `lib/office.ts`. The visitor rig is isolated in `lib/visitor.ts`. A detailed model can replace the visible geometry while preserving the collision shapes, hinge and movement controller.

Select **First person** or press **V** during a visit to see through the visitor’s eyes. Select **Third person** or press **V** again to restore the follow camera. Both views work in guided mode.

At the rear workspace windows beside the meeting room, press **E** or tap **Open curtains** to raise the roller blinds. Sunlight follows the rising rail across the furniture and floor. The camera moves through the open pane, glides above the courtyard and tilts toward the canopy. Pause the shot or select **Back to studio** to resume at the window. The guided visit includes this stop. Select **Courtyard cinematic** at the entrance or open `/?courtyard` to start at the window. Reduced-motion preferences show a still with optional film playback.

Walk with WASD or the arrow keys, drag to look, and press E for the current action. Approach the lounge sofa or an accessible desk chair to sit. Open `/?lounge` to begin beside the sofa. Choose **Stand up** to return to the same clear floor space. For doors and blinds, the visitor steps up to the handle or chain and operates it with their right hand. Touch devices have a joystick, swipe camera and contextual button. Guided mode follows the same collision world. **Exit guide** hands over at the current position.

## Enquiries

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_CONTACT_ENDPOINT` to the deployed Phew backend’s full public `/api/contacts` URL. Set `NEXT_PUBLIC_BUSINESS_INBOX` separately to show a direct email option. Both values are public build-time settings. Rebuild after changing them. Configure the contact server to accept the deployed site’s origin through CORS. Local previews default to port 5000. Hosted builds without an endpoint try the same-origin `/api/contacts` route for installations with a reverse proxy.

For this local preview the Phew API runs on `127.0.0.1:5000`. It saves office enquiries in the dedicated `phew_office` database under `.local/mongo`. The local database and backend working copy are ignored by Git. To restart after a reboot, run these in separate terminals from the `office` directory:

```sh
mongod --dbpath .local/mongo --bind_ip 127.0.0.1 --port 27391
npm run contacts:local
npm start
```

On a fresh checkout, create `.local/mongo` first. The local adapter can reuse an existing Phew backend checkout with its dependencies installed. Set `PHEW_BACKEND_DIR` to that directory if it is outside the default sibling `phew-web-new/backend` location. To use an existing MongoDB deployment, supply `MONGO_URI` to the adapter.

The form posts name, email and message. It confirms receipt only on HTTP 201 and a JSON body containing `success: true`. The existing backend stores accepted enquiries in MongoDB. Email notifications require a delivery integration on that backend. Failed submissions retain the visitor’s draft.

## Browser checks

Start the production server, then run `node tests/walkthrough.cjs`. Use `BASE_URL` for a different server, and `CHROME_PATH` to select another installed Chrome executable. A final argument of `desktop` or `mobile` runs one viewport. Tests use actual key, pointer and touch events. The `?inspect` URL enables read-only position and camera measurements on the canvas. The contact response is intercepted during testing to avoid recording test enquiries.
