// What shows while a page is waiting on the server: the Pull Up logo with its dot bouncing.
// (the bounce itself is in index.css, under "The loader")
function Loader() {
    return (
        // role="status" makes screen readers say "Loading" without interrupting
        <div className="loader" role="status">
            <p className="loader-word" aria-hidden="true">
                Pull Up<span className="loader-dot"></span>
            </p>
            <span className="visually-hidden">Loading</span>
        </div>
    );
}

export default Loader;
